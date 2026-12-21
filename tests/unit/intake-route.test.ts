import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  openAiCreate: vi.fn(),
  rateLimit: vi.fn(),
}));

vi.mock("openai", () => ({
  default: vi.fn().mockImplementation(() => ({
    chat: { completions: { create: mocks.openAiCreate } },
  })),
}));

vi.mock("@upstash/ratelimit", () => ({
  Ratelimit: class {
    constructor() {}
    static slidingWindow() {
      return {};
    }
    async limit() {
      return mocks.rateLimit();
    }
  },
}));

import { Redis } from "@upstash/redis";
import { POST } from "@/app/api/intake/route";
import { setRedisFactoryForTests } from "@/lib/rate-limit";

function request() {
  return new Request("http://localhost/api/intake", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      description: "We run a customer support assistant with 20,000 API requests every month.",
    }),
  });
}

describe("POST /api/intake budget gate", () => {
  beforeEach(() => {
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("OPENAI_API_KEY", "test-key");
    vi.stubEnv("OPENAI_INTAKE_MODEL", "gpt-6-luna");
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://example.upstash.io");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "test-token");
    mocks.openAiCreate.mockReset();
    mocks.rateLimit.mockReset().mockResolvedValue({
      success: true,
      remaining: 9,
      reset: Date.now() + 60_000,
    });
    setRedisFactoryForTests(null);
  });

  afterEach(() => {
    setRedisFactoryForTests(null);
    vi.unstubAllEnvs();
  });

  it("does not call OpenAI when the shared daily cap rejects the reservation", async () => {
    const fakeRedis = {
      eval: vi.fn().mockResolvedValue([0, 5_000_000, 0, "cap"]),
    } as unknown as Redis;
    setRedisFactoryForTests(() => fakeRedis);

    const response = await POST(request());
    const payload = await response.json();

    expect(response.status).toBe(429);
    expect(payload.code).toBe("DAILY_CAP_REACHED");
    expect(mocks.openAiCreate).not.toHaveBeenCalled();
  });

  it("rejects an unpriced model override before rate limiting or calling OpenAI", async () => {
    vi.stubEnv("OPENAI_INTAKE_MODEL", "gpt-4o-mini");

    const response = await POST(request());
    const payload = await response.json();

    expect(response.status).toBe(503);
    expect(payload.code).toBe("UNPRICED_INTAKE_MODEL");
    expect(mocks.rateLimit).not.toHaveBeenCalled();
    expect(mocks.openAiCreate).not.toHaveBeenCalled();
  });

  it("fails closed before OpenAI when production Redis is unavailable", async () => {
    setRedisFactoryForTests(() => null);
    vi.stubEnv("NODE_ENV", "production");

    const response = await POST(request());
    const payload = await response.json();

    expect(response.status).toBe(503);
    expect(payload.code).toBe("RATE_LIMIT_BACKEND_UNAVAILABLE");
    expect(mocks.openAiCreate).not.toHaveBeenCalled();
  });
});
