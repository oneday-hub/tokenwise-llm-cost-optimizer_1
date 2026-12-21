import { randomUUID } from "node:crypto";
import { isIP } from "node:net";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

const DEFAULT_DAILY_CAP_USD = 5;
const MICRO_USD_PER_USD = 1_000_000;
const REDIS_TTL_SECONDS = 60 * 60 * 48;

type RedisFactory = () => Redis | null;
const IS_TEST_RUNTIME =
  process.env.NODE_ENV === "test" || process.env.VITEST === "true";
let redisFactoryForTests: RedisFactory | null = null;

/**
 * Test-only dependency injection. This is guarded so production code cannot
 * replace the configured Redis client at runtime.
 */
export function setRedisFactoryForTests(factory: RedisFactory | null): void {
  if (!IS_TEST_RUNTIME) {
    throw new Error("Redis test injection is only available from the Vitest runner.");
  }
  redisFactoryForTests = factory;
}

function isLocalFallbackAllowed(): boolean {
  return process.env.NODE_ENV === "development" || process.env.NODE_ENV === "test";
}

function getRedisClient(): Redis | null {
  if (redisFactoryForTests) return redisFactoryForTests();

  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return new Redis({ url, token });
}

export function getDailySpendCapUsd(): number {
  const raw = process.env.LLM_DAILY_SPEND_CAP_USD;
  if (raw === undefined || raw.trim() === "") return DEFAULT_DAILY_CAP_USD;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_DAILY_CAP_USD;
}

function getUtcDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function getDailyRedisKeys(utcDate: string): [string, string] {
  return [
    `tokenwise:llm-spend:v2:${utcDate}`,
    `tokenwise:llm-reservations:v2:${utcDate}`,
  ];
}

export function getClientIp(request: Request): string {
  const trustedProxy =
    process.env.VERCEL === "1" || process.env.TRUSTED_PROXY_HEADERS === "true";

  if (trustedProxy) {
    // On Vercel, x-real-ip is the platform-provided single client address.
    // Prefer it over x-forwarded-for, which can contain a client-supplied chain.
    const realIp = request.headers.get("x-real-ip")?.trim();
    if (realIp && isIP(realIp)) return realIp;

    const forwarded = request.headers.get("x-forwarded-for");
    const candidate = forwarded?.split(",")[0]?.trim();
    if (candidate && isIP(candidate)) return candidate;
    return "unknown";
  }

  // Ignore caller-supplied forwarding headers outside a trusted proxy.
  return isLocalFallbackAllowed() ? "127.0.0.1" : "unknown";
}

const memoryBuckets = new Map<string, number[]>();
const memoryDailySpend = new Map<string, number>();
type MemoryReservationState = "reserved" | "settled" | "uncertain";
const memoryReservations = new Map<
  string,
  { utcDate: string; reservedMicroUsd: number; state: MemoryReservationState }
>();

function checkMemoryRateLimit(
  key: string,
  limit: number,
  windowMs: number
): { allowed: boolean; remaining: number; resetAt: number } {
  const now = Date.now();
  const existing = (memoryBuckets.get(key) ?? []).filter((ts) => now - ts < windowMs);
  if (existing.length >= limit) {
    const oldest = existing[0] ?? now;
    return { allowed: false, remaining: 0, resetAt: oldest + windowMs };
  }
  existing.push(now);
  memoryBuckets.set(key, existing);
  return {
    allowed: true,
    remaining: Math.max(0, limit - existing.length),
    resetAt: now + windowMs,
  };
}

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
  backend: "upstash" | "memory" | "unavailable";
};

function unavailableRateLimit(): RateLimitResult {
  return {
    allowed: false,
    remaining: 0,
    retryAfterSeconds: 60,
    backend: "unavailable",
  };
}

function memoryRateLimit(
  namespace: "intake" | "lead",
  ip: string,
  limit: number,
  windowSeconds: number
): RateLimitResult {
  const mem = checkMemoryRateLimit(
    `tokenwise:rl:${namespace}:${ip}`,
    limit,
    windowSeconds * 1000
  );
  return {
    allowed: mem.allowed,
    remaining: mem.remaining,
    retryAfterSeconds: Math.max(1, Math.ceil((mem.resetAt - Date.now()) / 1000)),
    backend: "memory",
  };
}

export async function enforceRateLimit(
  namespace: "intake" | "lead",
  ip: string,
  limit: number,
  windowSeconds: number
): Promise<RateLimitResult> {
  let redis: Redis | null = null;
  try {
    redis = getRedisClient();
  } catch {
    if (!isLocalFallbackAllowed()) return unavailableRateLimit();
  }

  if (redis) {
    try {
      const limiter = new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(limit, `${windowSeconds} s`),
        prefix: `tokenwise:rl:${namespace}`,
      });
      const result = await limiter.limit(ip);
      const retryAfterSeconds = Math.max(1, Math.ceil((result.reset - Date.now()) / 1000));
      return {
        allowed: result.success,
        remaining: result.remaining,
        retryAfterSeconds,
        backend: "upstash",
      };
    } catch {
      if (!isLocalFallbackAllowed()) return unavailableRateLimit();
    }
  } else if (!isLocalFallbackAllowed()) {
    return unavailableRateLimit();
  }

  return memoryRateLimit(namespace, ip, limit, windowSeconds);
}

export interface LlmBudgetReservation {
  reservationId: string;
  utcDate: string;
  reservedMicroUsd: number;
  backend: "upstash" | "memory";
}

export type BudgetReservationResult =
  | {
      status: "reserved";
      allowed: true;
      reservation: LlmBudgetReservation;
      spentUsd: number;
      capUsd: number;
    }
  | {
      status: "cap-reached";
      allowed: false;
      spentUsd: number;
      capUsd: number;
    }
  | {
      status: "duplicate";
      allowed: false;
      spentUsd: number;
      capUsd: number;
    }
  | {
      status: "unavailable";
      allowed: false;
      spentUsd: number;
      capUsd: number;
    };

export type BudgetSettlementResult =
  | "settled"
  | "already-settled"
  | "uncertain"
  | "already-uncertain"
  | "missing"
  | "unavailable";

/**
 * Reserve a maximum possible charge before an OpenAI request.
 *
 * The Lua script performs the read/check/increment/reservation-record/TTL
 * operations atomically across all serverless instances.
 */
export const RESERVE_DAILY_LLM_BUDGET_SCRIPT = String.raw`
-- tokenwise-reserve-daily-budget-v1
local current = tonumber(redis.call("GET", KEYS[1]) or "0")
local existing = redis.call("HGET", KEYS[2], ARGV[1])
if existing then
  local reserved, state = string.match(existing, "^(%d+):([%w%-]+)$")
  return {2, current, tonumber(reserved) or 0, state or "unknown"}
end

local amount = tonumber(ARGV[2])
local cap = tonumber(ARGV[3])
local ttl = tonumber(ARGV[4])
if not amount or amount <= 0 or not cap or cap <= 0 then
  return {-1, current, 0, "invalid"}
end
if current + amount > cap then
  return {0, current, 0, "cap"}
end

local nextTotal = redis.call("INCRBY", KEYS[1], amount)
redis.call("HSET", KEYS[2], ARGV[1], tostring(amount) .. ":reserved")
redis.call("EXPIRE", KEYS[1], ttl)
redis.call("EXPIRE", KEYS[2], ttl)
return {1, nextTotal, amount, "reserved"}
`;

/**
 * Settle exactly once. If usage is unknown, the original reservation remains
 * charged and is marked uncertain; it is never released optimistically.
 */
export const SETTLE_DAILY_LLM_BUDGET_SCRIPT = String.raw`
-- tokenwise-settle-daily-budget-v1
local current = tonumber(redis.call("GET", KEYS[1]) or "0")
local existing = redis.call("HGET", KEYS[2], ARGV[1])
if not existing then
  return {0, current, 0, "missing"}
end

local reserved, state = string.match(existing, "^(%d+):([%w%-]+)$")
reserved = tonumber(reserved) or 0
state = state or "unknown"
if state ~= "reserved" then
  return {2, current, reserved, state}
end

local ttl = tonumber(ARGV[3])
if ARGV[2] == "unknown" then
  redis.call("HSET", KEYS[2], ARGV[1], tostring(reserved) .. ":uncertain")
  redis.call("EXPIRE", KEYS[1], ttl)
  redis.call("EXPIRE", KEYS[2], ttl)
  return {3, current, reserved, "uncertain"}
end

local actual = tonumber(ARGV[2])
if not actual or actual < 0 then
  return {-1, current, reserved, "invalid"}
end

-- The provider may already have charged this amount. Record it even if it
-- places the counter above the cap; subsequent reservations will be blocked.
local nextTotal = redis.call("INCRBY", KEYS[1], actual - reserved)
if nextTotal < 0 then
  redis.call("SET", KEYS[1], "0")
  nextTotal = 0
end
redis.call("HSET", KEYS[2], ARGV[1], tostring(actual) .. ":settled")
redis.call("EXPIRE", KEYS[1], ttl)
redis.call("EXPIRE", KEYS[2], ttl)
return {1, nextTotal, reserved, "settled"}
`;

function parseScriptResult(result: unknown): [number, number, number, string] | null {
  if (!Array.isArray(result) || result.length < 4) return null;
  const code = Number(result[0]);
  const current = Number(result[1]);
  const amount = Number(result[2]);
  const state = String(result[3]);
  if (![code, current, amount].every(Number.isFinite)) return null;
  return [code, current, amount, state];
}

function toUsd(microUsd: number): number {
  return microUsd / MICRO_USD_PER_USD;
}

function unavailableBudget(capUsd: number): BudgetReservationResult {
  return { status: "unavailable", allowed: false, spentUsd: 0, capUsd };
}

function reserveInMemory(
  reservationId: string,
  utcDate: string,
  reservedMicroUsd: number,
  capUsd: number
): BudgetReservationResult {
  const key = `tokenwise:llm-spend:v2:${utcDate}`;
  const existing = memoryReservations.get(reservationId);
  const current = memoryDailySpend.get(key) ?? 0;

  if (existing) {
    return {
      status: "duplicate",
      allowed: false,
      spentUsd: toUsd(current),
      capUsd,
    };
  }

  const capMicroUsd = Math.floor(capUsd * MICRO_USD_PER_USD);
  if (current + reservedMicroUsd > capMicroUsd) {
    return {
      status: "cap-reached",
      allowed: false,
      spentUsd: toUsd(current),
      capUsd,
    };
  }

  memoryDailySpend.set(key, current + reservedMicroUsd);
  memoryReservations.set(reservationId, {
    utcDate,
    reservedMicroUsd,
    state: "reserved",
  });

  return {
    status: "reserved",
    allowed: true,
    reservation: {
      reservationId,
      utcDate,
      reservedMicroUsd,
      backend: "memory",
    },
    spentUsd: toUsd(current + reservedMicroUsd),
    capUsd,
  };
}

export async function reserveDailyLlmBudget(
  maxCostMicroUsd: number,
  options: { reservationId?: string; now?: Date } = {}
): Promise<BudgetReservationResult> {
  const capUsd = getDailySpendCapUsd();
  const capMicroUsd = Math.floor(capUsd * MICRO_USD_PER_USD);
  const reservationId = options.reservationId ?? randomUUID();
  const utcDate = getUtcDateKey(options.now ?? new Date());
  const amount = Math.ceil(maxCostMicroUsd);

  if (!Number.isSafeInteger(amount) || amount <= 0) {
    return unavailableBudget(capUsd);
  }

  let redis: Redis | null = null;
  try {
    redis = getRedisClient();
  } catch {
    if (!isLocalFallbackAllowed()) return unavailableBudget(capUsd);
  }

  if (!redis) {
    if (!isLocalFallbackAllowed()) return unavailableBudget(capUsd);
    return reserveInMemory(reservationId, utcDate, amount, capUsd);
  }

  const [spendKey, reservationsKey] = getDailyRedisKeys(utcDate);
  try {
    const result = parseScriptResult(
      await redis.eval<unknown[]>(
        RESERVE_DAILY_LLM_BUDGET_SCRIPT,
        [spendKey, reservationsKey],
        [reservationId, String(amount), String(capMicroUsd), String(REDIS_TTL_SECONDS)]
      )
    );
    if (!result) return unavailableBudget(capUsd);

    const [code, currentMicroUsd, storedAmount, state] = result;
    if (code === 1) {
      return {
        status: "reserved",
        allowed: true,
        reservation: {
          reservationId,
          utcDate,
          reservedMicroUsd: storedAmount,
          backend: "upstash",
        },
        spentUsd: toUsd(currentMicroUsd),
        capUsd,
      };
    }
    if (code === 0) {
      return {
        status: "cap-reached",
        allowed: false,
        spentUsd: toUsd(currentMicroUsd),
        capUsd,
      };
    }
    if (code === 2) {
      return {
        status: "duplicate",
        allowed: false,
        spentUsd: toUsd(currentMicroUsd),
        capUsd,
      };
    }
    return unavailableBudget(capUsd);
  } catch {
    if (!isLocalFallbackAllowed()) return unavailableBudget(capUsd);
    return reserveInMemory(reservationId, utcDate, amount, capUsd);
  }
}

export async function settleDailyLlmBudget(
  reservation: LlmBudgetReservation,
  actualCostMicroUsd: number | null
): Promise<BudgetSettlementResult> {
  if (
    actualCostMicroUsd !== null &&
    (!Number.isFinite(actualCostMicroUsd) || actualCostMicroUsd < 0)
  ) {
    return "unavailable";
  }

  const actual = actualCostMicroUsd === null ? null : Math.ceil(actualCostMicroUsd);

  if (reservation.backend === "memory") {
    const record = memoryReservations.get(reservation.reservationId);
    if (!record || record.utcDate !== reservation.utcDate) return "missing";
    if (record.state === "settled") return "already-settled";
    if (record.state === "uncertain") return "already-uncertain";

    if (actual === null) {
      record.state = "uncertain";
      return "uncertain";
    }

    const key = `tokenwise:llm-spend:v2:${reservation.utcDate}`;
    const current = memoryDailySpend.get(key) ?? 0;
    memoryDailySpend.set(
      key,
      Math.max(0, current - record.reservedMicroUsd + actual)
    );
    record.state = "settled";
    return "settled";
  }

  let redis: Redis | null = null;
  try {
    redis = getRedisClient();
  } catch {
    return "unavailable";
  }
  if (!redis) return "unavailable";

  const [spendKey, reservationsKey] = getDailyRedisKeys(reservation.utcDate);
  try {
    const result = parseScriptResult(
      await redis.eval<unknown[]>(
        SETTLE_DAILY_LLM_BUDGET_SCRIPT,
        [spendKey, reservationsKey],
        [
          reservation.reservationId,
          actual === null ? "unknown" : String(actual),
          String(REDIS_TTL_SECONDS),
        ]
      )
    );
    if (!result) return "unavailable";

    const [code, , , state] = result;
    if (code === 1) return "settled";
    if (code === 2) {
      return state === "settled"
        ? "already-settled"
        : state === "uncertain"
          ? "already-uncertain"
          : "missing";
    }
    if (code === 3) return "uncertain";
    if (code === 0) return "missing";
    return "unavailable";
  } catch {
    // Keep the Redis reservation as-is. Never fall back to process memory here.
    return "unavailable";
  }
}
