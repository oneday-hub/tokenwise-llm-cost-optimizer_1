import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

const DEFAULT_DAILY_CAP_USD = 5;

/** Conservative worst-case cost estimate per intake request (input ~800 tok + output ~700 tok on gpt-4o-mini) */
export const ESTIMATED_MAX_INTAKE_COST_USD = 0.002;

export function getDailySpendCapUsd(): number {
  const raw = Number(process.env.LLM_DAILY_SPEND_CAP_USD);
  if (Number.isFinite(raw) && raw > 0) return raw;
  return DEFAULT_DAILY_CAP_USD;
}

function getRedisClient(): Redis | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return new Redis({ url, token });
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  const realIp = request.headers.get("x-real-ip");
  if (realIp) return realIp.trim();
  return "127.0.0.1";
}

// In-memory sliding window fallback when Upstash env vars are not configured (local dev/tests)
const memoryBuckets = new Map<string, number[]>();
const memoryDailySpend = new Map<string, number>();

function checkMemoryRateLimit(key: string, limit: number, windowMs: number): { allowed: boolean; remaining: number; resetAt: number } {
  const now = Date.now();
  const existing = (memoryBuckets.get(key) ?? []).filter((ts) => now - ts < windowMs);
  if (existing.length >= limit) {
    const oldest = existing[0] ?? now;
    return { allowed: false, remaining: 0, resetAt: oldest + windowMs };
  }
  existing.push(now);
  memoryBuckets.set(key, existing);
  return { allowed: true, remaining: Math.max(0, limit - existing.length), resetAt: now + windowMs };
}

export async function enforceRateLimit(
  namespace: "intake" | "lead",
  ip: string,
  limit: number,
  windowSeconds: number
): Promise<{ allowed: boolean; remaining: number; retryAfterSeconds: number; backend: "upstash" | "memory" }> {
  const redis = getRedisClient();
  const key = `tokenwise:rl:${namespace}:${ip}`;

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
      // Fall back to memory limiter if Redis is temporarily unreachable
    }
  }

  const mem = checkMemoryRateLimit(key, limit, windowSeconds * 1000);
  return {
    allowed: mem.allowed,
    remaining: mem.remaining,
    retryAfterSeconds: Math.max(1, Math.ceil((mem.resetAt - Date.now()) / 1000)),
    backend: "memory",
  };
}

function getTodayKey(): string {
  return `tokenwise:llm-spend:${new Date().toISOString().slice(0, 10)}`;
}

/**
 * Reserves estimated cost against the hard daily USD cap BEFORE calling OpenAI.
 * If reserving would exceed the daily cap, the call is blocked immediately.
 */
export async function reserveDailyLlmBudget(
  estimatedCostUsd: number = ESTIMATED_MAX_INTAKE_COST_USD
): Promise<{ allowed: boolean; spentUsd: number; capUsd: number }> {
  const capUsd = getDailySpendCapUsd();
  const key = getTodayKey();
  const redis = getRedisClient();
  const microCost = Math.ceil(estimatedCostUsd * 1_000_000);
  const microCap = Math.floor(capUsd * 1_000_000);

  if (redis) {
    try {
      const nextMicro = await redis.incrby(key, microCost);
      // Set 48h TTL on first write of the day
      if (nextMicro === microCost) {
        await redis.expire(key, 60 * 60 * 48);
      }
      if (nextMicro > microCap) {
        await redis.decrby(key, microCost);
        return {
          allowed: false,
          spentUsd: (nextMicro - microCost) / 1_000_000,
          capUsd,
        };
      }
      return {
        allowed: true,
        spentUsd: nextMicro / 1_000_000,
        capUsd,
      };
    } catch {
      // Fail safely to in-memory cap if Redis errors
    }
  }

  const currentMicro = memoryDailySpend.get(key) ?? 0;
  if (currentMicro + microCost > microCap) {
    return { allowed: false, spentUsd: currentMicro / 1_000_000, capUsd };
  }
  const next = currentMicro + microCost;
  memoryDailySpend.set(key, next);
  return { allowed: true, spentUsd: next / 1_000_000, capUsd };
}

/**
 * Reconciles actual OpenAI token spend after a call completes.
 * Adjusts the reserved estimate up or down to match exact billed usage.
 */
export async function reconcileDailyLlmBudget(
  actualCostUsd: number,
  reservedCostUsd: number = ESTIMATED_MAX_INTAKE_COST_USD
): Promise<void> {
  const deltaMicro = Math.round((actualCostUsd - reservedCostUsd) * 1_000_000);
  if (deltaMicro === 0) return;

  const key = getTodayKey();
  const redis = getRedisClient();

  if (redis) {
    try {
      await redis.incrby(key, deltaMicro);
      return;
    } catch {
      // ignore reconciliation failure
    }
  }

  const current = memoryDailySpend.get(key) ?? 0;
  memoryDailySpend.set(key, Math.max(0, current + deltaMicro));
}
