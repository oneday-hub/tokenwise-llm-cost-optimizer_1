import { describe, expect, it } from "vitest";
import {
  INTAKE_MAX_CHARS,
  intakeOutputSchema,
  intakeRequestSchema,
  leadCaptureSchema,
} from "@/lib/schemas";
import { enforceRateLimit, reserveDailyLlmBudget } from "@/lib/rate-limit";

describe("LLM intake output validation", () => {
  it("accepts valid structured JSON output and preserves inferredFields", () => {
    const llmPayload = {
      lines: [
        {
          name: "Support bot",
          provider: "openai",
          modelId: "gpt-4o",
          requestsPerMonth: 40000,
          avgInputTokens: 1800,
          avgOutputTokens: 450,
          taskType: "chat",
          qualityRequirement: "balanced",
          repeatedPrefixShare: 55,
          batchEligibleShare: 0,
          inferredFields: ["avgInputTokens", "avgOutputTokens", "repeatedPrefixShare"],
        },
        {
          name: "Nightly ticket tagger",
          provider: "openai",
          modelId: "gpt-4o",
          requestsPerMonth: 200000,
          avgInputTokens: 650,
          avgOutputTokens: 60,
          taskType: "classification",
          qualityRequirement: "cheapest",
          repeatedPrefixShare: 20,
          batchEligibleShare: 100,
          inferredFields: ["avgInputTokens", "avgOutputTokens", "qualityRequirement"],
        },
      ],
      assumptionsNote: "Estimated token counts and system prompt prefix share from description.",
    };

    const parsed = intakeOutputSchema.safeParse(llmPayload);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.lines).toHaveLength(2);
      expect(parsed.data.lines[0].inferredFields).toContain("avgInputTokens");
      expect(parsed.data.lines[1].batchEligibleShare).toBe(100);
    }
  });

  it("rejects unknown model IDs and provider/model mismatches from AI output", () => {
    const baseLine = {
      name: "Generated workload",
      provider: "openai",
      modelId: "not-in-catalog",
      requestsPerMonth: 1000,
      avgInputTokens: 500,
      avgOutputTokens: 100,
      taskType: "chat",
      qualityRequirement: "balanced",
      repeatedPrefixShare: 10,
      batchEligibleShare: 0,
    };
    expect(intakeOutputSchema.safeParse({ lines: [baseLine] }).success).toBe(false);
    expect(
      intakeOutputSchema.safeParse({
        lines: [{ ...baseLine, provider: "anthropic", modelId: "gpt-4o" }],
      }).success
    ).toBe(false);
  });

  it("rejects hallucinated provider, negative token counts, and empty lines", () => {
    const badProvider = intakeOutputSchema.safeParse({
      lines: [
        {
          name: "Bot",
          provider: "made-up-provider",
          modelId: "gpt-4o",
          requestsPerMonth: 1000,
          avgInputTokens: 500,
          avgOutputTokens: 100,
          taskType: "chat",
          qualityRequirement: "balanced",
          repeatedPrefixShare: 10,
          batchEligibleShare: 0,
        },
      ],
    });
    expect(badProvider.success).toBe(false);

    const negativeTokens = intakeOutputSchema.safeParse({
      lines: [
        {
          name: "Bot",
          provider: "openai",
          modelId: "gpt-4o",
          requestsPerMonth: 1000,
          avgInputTokens: -50,
          avgOutputTokens: 100,
          taskType: "chat",
          qualityRequirement: "balanced",
          repeatedPrefixShare: 10,
          batchEligibleShare: 0,
        },
      ],
    });
    expect(negativeTokens.success).toBe(false);

    const emptyLines = intakeOutputSchema.safeParse({ lines: [] });
    expect(emptyLines.success).toBe(false);
  });

  it("rejects prompt injection/oversized intake strings above max length", () => {
    const tooLong = "a".repeat(INTAKE_MAX_CHARS + 50);
    expect(intakeRequestSchema.safeParse({ description: tooLong }).success).toBe(false);
    expect(intakeRequestSchema.safeParse({ description: "short" }).success).toBe(false);
    expect(
      intakeRequestSchema.safeParse({
        description: "We run 50k chats/month on Claude Sonnet with a shared system prompt.",
      }).success
    ).toBe(true);
  });

  it("rejects lead form submissions when anti-bot honeypot field is filled", () => {
    const botSubmission = leadCaptureSchema.safeParse({
      email: "bot@spammer.example",
      website: "https://spam.example",
    });
    expect(botSubmission.success).toBe(false);

    const humanSubmission = leadCaptureSchema.safeParse({
      email: "founder@startup.com",
      companyName: "Acme AI",
      role: "CTO",
      monthlySpendBand: "2000_10000",
      website: "",
    });
    expect(humanSubmission.success).toBe(true);
  });
});

describe("Abuse protection guards (memory fallback)", () => {
  it("blocks IP requests exceeding sliding-window rate limit", async () => {
    const testIp = `203.0.113.${Math.floor(Math.random() * 200)}`;
    const first = await enforceRateLimit("intake", testIp, 2, 60);
    const second = await enforceRateLimit("intake", testIp, 2, 60);
    const third = await enforceRateLimit("intake", testIp, 2, 60);

    expect(first.allowed).toBe(true);
    expect(second.allowed).toBe(true);
    expect(third.allowed).toBe(false);
    expect(third.remaining).toBe(0);
  });

  it("enforces hard daily USD LLM spend cap before calling OpenAI", async () => {
    const result = await reserveDailyLlmBudget(5_000_001); // micro-USD, just above the $5 cap
    expect(result.status).toBe("cap-reached");
    expect(result.allowed).toBe(false);
    expect(result.capUsd).toBe(5);
  });
});
