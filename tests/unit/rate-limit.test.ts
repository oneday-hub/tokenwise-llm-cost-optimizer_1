import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Redis } from "@upstash/redis";
import {
  enforceRateLimit,
  getClientIp,
  reserveDailyLlmBudget,
  setRedisFactoryForTests,
  settleDailyLlmBudget,
} from "@/lib/rate-limit";

function createAtomicRedisMock() {
  const spend = new Map<string, number>();
  const reservations = new Map<string, { amount: number; state: string }>();
  const evalMock = vi.fn(async (script: string, keys: string[], args: unknown[]) => {
    const spendKey = keys[0];
    const reservationKey = keys[1];
    const current = spend.get(spendKey) ?? 0;
    const id = String(args[0]);
    const recordKey = `${reservationKey}:${id}`;

    if (script.includes("tokenwise-reserve-daily-budget-v1")) {
      const amount = Number(args[1]);
      const cap = Number(args[2]);
      const existing = reservations.get(recordKey);
      if (existing) return [2, current, existing.amount, existing.state];
      if (current + amount > cap) return [0, current, 0, "cap"];
      const next = current + amount;
      spend.set(spendKey, next);
      reservations.set(recordKey, { amount, state: "reserved" });
      return [1, next, amount, "reserved"];
    }

    if (script.includes("tokenwise-settle-daily-budget-v1")) {
      const existing = reservations.get(recordKey);
      if (!existing) return [0, current, 0, "missing"];
      if (existing.state !== "reserved") {
        return [2, current, existing.amount, existing.state];
      }
      if (String(args[1]) === "unknown") {
        existing.state = "uncertain";
        return [3, current, existing.amount, "uncertain"];
      }
      const actual = Number(args[1]);
      const next = Math.max(0, current - existing.amount + actual);
      spend.set(spendKey, next);
      existing.amount = actual;
      existing.state = "settled";
      return [1, next, current, "settled"];
    }

    throw new Error("Unexpected Redis script");
  });

  return {
    redis: { eval: evalMock } as unknown as Redis,
    spend,
    reservations,
    evalMock,
  };
}

describe("distributed daily LLM budget reservations", () => {
  beforeEach(() => {
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("LLM_DAILY_SPEND_CAP_USD", "5");
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://example.upstash.io");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "test-token");
    setRedisFactoryForTests(null);
  });

  afterEach(() => {
    setRedisFactoryForTests(null);
    vi.unstubAllEnvs();
  });

  it("fails closed in production when Redis is not configured", async () => {
    vi.stubEnv("NODE_ENV", "production");
    setRedisFactoryForTests(() => null);

    const reservation = await reserveDailyLlmBudget(1_000);
    const rateLimit = await enforceRateLimit("intake", "unknown", 10, 600);

    expect(reservation.status).toBe("unavailable");
    expect(reservation.allowed).toBe(false);
    expect(rateLimit.allowed).toBe(false);
    expect(rateLimit.backend).toBe("unavailable");
  });

  it("uses memory fallback only in development or tests", async () => {
    setRedisFactoryForTests(() => null);
    const reservation = await reserveDailyLlmBudget(100_000, {
      reservationId: "local-reservation",
    });

    expect(reservation.status).toBe("reserved");
    if (reservation.status === "reserved") {
      expect(reservation.reservation.backend).toBe("memory");
      expect(await settleDailyLlmBudget(reservation.reservation, null)).toBe("uncertain");
    }
  });

  it("blocks an unconfigured production rate limiter instead of trusting memory", async () => {
    vi.stubEnv("NODE_ENV", "production");
    setRedisFactoryForTests(() => null);
    const result = await enforceRateLimit("intake", "203.0.113.10", 2, 60);
    expect(result.backend).toBe("unavailable");
    expect(result.allowed).toBe(false);
  });

  it("atomically allows only one of two concurrent reservations that exceed the remaining cap", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const fake = createAtomicRedisMock();
    setRedisFactoryForTests(() => fake.redis);

    const results = await Promise.all([
      reserveDailyLlmBudget(4_000_000, { reservationId: "concurrent-a" }),
      reserveDailyLlmBudget(4_000_000, { reservationId: "concurrent-b" }),
    ]);

    expect(results.filter((result) => result.status === "reserved")).toHaveLength(1);
    expect(results.filter((result) => result.status === "cap-reached")).toHaveLength(1);
    expect([...fake.spend.values()][0]).toBe(4_000_000);
  });

  it("does not double-reserve a duplicate reservation ID", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const fake = createAtomicRedisMock();
    setRedisFactoryForTests(() => fake.redis);

    const first = await reserveDailyLlmBudget(250_000, { reservationId: "same-id" });
    const duplicate = await reserveDailyLlmBudget(250_000, { reservationId: "same-id" });

    expect(first.status).toBe("reserved");
    expect(duplicate.status).toBe("duplicate");
    expect([...fake.spend.values()][0]).toBe(250_000);
  });

  it("settles actual usage once and ignores duplicate settlement attempts", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const fake = createAtomicRedisMock();
    setRedisFactoryForTests(() => fake.redis);

    const reserved = await reserveDailyLlmBudget(500_000, {
      reservationId: "settle-once",
    });
    expect(reserved.status).toBe("reserved");
    if (reserved.status !== "reserved") return;

    expect(await settleDailyLlmBudget(reserved.reservation, 120_000)).toBe("settled");
    expect(await settleDailyLlmBudget(reserved.reservation, 300_000)).toBe("already-settled");
    expect([...fake.spend.values()][0]).toBe(120_000);
  });

  it("keeps the reservation when provider usage is unknown", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const fake = createAtomicRedisMock();
    setRedisFactoryForTests(() => fake.redis);

    const reserved = await reserveDailyLlmBudget(600_000, {
      reservationId: "uncertain-usage",
    });
    expect(reserved.status).toBe("reserved");
    if (reserved.status !== "reserved") return;

    expect(await settleDailyLlmBudget(reserved.reservation, null)).toBe("uncertain");
    expect(await settleDailyLlmBudget(reserved.reservation, 0)).toBe("already-uncertain");
    expect([...fake.spend.values()][0]).toBe(600_000);
  });

  it("settles against the UTC day recorded by the reservation", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const fake = createAtomicRedisMock();
    setRedisFactoryForTests(() => fake.redis);

    const reserved = await reserveDailyLlmBudget(100_000, {
      reservationId: "midnight-boundary",
      now: new Date("2026-12-21T23:59:59.000Z"),
    });
    expect(reserved.status).toBe("reserved");
    if (reserved.status !== "reserved") return;

    expect(reserved.reservation.utcDate).toBe("2026-12-21");
    expect(await settleDailyLlmBudget(reserved.reservation, 50_000)).toBe("settled");
    expect(fake.spend.get("tokenwise:llm-spend:v2:2026-12-21")).toBe(50_000);
  });
});

describe("trusted client IP extraction", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("trusts Vercel's overwritten client IP header", () => {
    vi.stubEnv("VERCEL", "1");
    const request = new Request("https://tokenwise.example/api/intake", {
      headers: {
        "x-real-ip": "203.0.113.25",
        "x-forwarded-for": "198.51.100.99, 10.0.0.1",
      },
    });
    expect(getClientIp(request)).toBe("203.0.113.25");
  });

  it("ignores caller-supplied forwarded headers outside a trusted proxy", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL", "");
    vi.stubEnv("TRUSTED_PROXY_HEADERS", "false");
    const request = new Request("https://tokenwise.example/api/intake", {
      headers: { "x-forwarded-for": "198.51.100.99" },
    });
    expect(getClientIp(request)).toBe("unknown");
  });

  it("accepts forwarding headers only when an operator explicitly trusts the proxy", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL", "");
    vi.stubEnv("TRUSTED_PROXY_HEADERS", "true");
    const request = new Request("https://tokenwise.example/api/intake", {
      headers: { "x-real-ip": "198.51.100.20" },
    });
    expect(getClientIp(request)).toBe("198.51.100.20");
  });
});
