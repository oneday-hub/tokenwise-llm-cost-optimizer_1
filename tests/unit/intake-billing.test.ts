import { describe, expect, it } from "vitest";
import { MODEL_CATALOG } from "@/lib/pricing";
import {
  INTAKE_MODEL_PRICING,
  calculateActualIntakeCostMicroUsd,
  DEFAULT_OPENAI_INTAKE_MODEL,
  estimateMaximumIntakeCostMicroUsd,
  resolveIntakeModelPricing,
} from "@/lib/intake-billing";

describe("model-specific intake budget pricing", () => {
  it("uses a currently supported default model with an explicit verified price", () => {
    const model = resolveIntakeModelPricing();
    expect(DEFAULT_OPENAI_INTAKE_MODEL).toBe("gpt-6-luna");
    expect(model?.modelId).toBe("gpt-6-luna");
    expect(model?.inputPer1M).toBe(0.1);
    expect(model?.outputPer1M).toBe(0.5);
  });

  it("keeps the intake allowlist aligned with active verified OpenAI catalogue models and prices", () => {
    for (const model of Object.values(INTAKE_MODEL_PRICING)) {
      const catalog = MODEL_CATALOG.find((candidate) => candidate.id === model.modelId);
      expect(catalog, model.modelId).toBeDefined();
      expect(catalog?.provider).toBe("openai");
      expect(catalog?.providerModelId).toBe(model.modelId);
      expect(catalog?.availability).toBe("active");
      expect(catalog?.pricingVerification).toBe("verified");
      expect(model.inputPer1M).toBe(catalog?.inputPer1M);
      expect(model.outputPer1M).toBe(catalog?.outputPer1M);
      expect(model.cachedInputPer1M).toBe(catalog?.cacheReadPer1M);

      const cacheWriteRate = catalog?.cacheWriteRates.find(
        (rate) => rate.retention === "30m"
      );
      expect(model.cacheWritePer1M).toBe(cacheWriteRate?.pricePer1M);
    }
  });

  it("calculates different reservations for different configured models", () => {
    const luna = resolveIntakeModelPricing("gpt-6-luna");
    const astra = resolveIntakeModelPricing("gpt-6.3-astra");
    expect(luna).not.toBeNull();
    expect(astra).not.toBeNull();

    const common = {
      systemPrompt: "A fixed intake system prompt.",
      userDescription: "We run a support assistant.",
      responseFormat: { type: "json_schema", json_schema: { schema: { type: "object" } } },
    };
    const lunaMax = estimateMaximumIntakeCostMicroUsd({ ...common, model: luna! });
    const astraMax = estimateMaximumIntakeCostMicroUsd({ ...common, model: astra! });
    expect(astraMax).toBeGreaterThan(lunaMax);
  });

  it("rejects a model override without a verified budget price", () => {
    expect(resolveIntakeModelPricing("made-up-model")).toBeNull();
    expect(resolveIntakeModelPricing("gpt-4o-mini")).toBeNull();
    expect(resolveIntakeModelPricing("gpt-5.4-mini")).toBeNull();
    expect(resolveIntakeModelPricing("gpt-5.4-mini-2026-03-17")).toBeNull();
  });

  it("reserves for the full UTF-8 prompt, response schema, output cap, and safety margin", () => {
    const model = resolveIntakeModelPricing("gpt-6-luna")!;
    const small = estimateMaximumIntakeCostMicroUsd({
      model,
      systemPrompt: "small",
      userDescription: "small",
      responseFormat: {},
    });
    const larger = estimateMaximumIntakeCostMicroUsd({
      model,
      systemPrompt: "s".repeat(2_000),
      userDescription: "u".repeat(2_000),
      responseFormat: { schema: "z".repeat(1_000) },
    });
    expect(larger).toBeGreaterThan(small);
    expect(small).toBeGreaterThan(0);
  });

  it("uses actual model-specific input, cached-input, and output prices", () => {
    const model = resolveIntakeModelPricing("gpt-6-luna")!;
    const actual = calculateActualIntakeCostMicroUsd(model, {
      prompt_tokens: 1_000,
      completion_tokens: 500,
      prompt_tokens_details: { cached_tokens: 400 },
    });
    // Uncached input is charged at the higher 30-minute cache-write rate:
    // 600 * $0.125 + 400 * $0.01 + 500 * $0.50 = 329 micro-USD.
    expect(actual).toBe(329);
  });

  it("returns unknown rather than zero when token usage is missing", () => {
    const model = resolveIntakeModelPricing()!;
    expect(calculateActualIntakeCostMicroUsd(model, null)).toBeNull();
    expect(
      calculateActualIntakeCostMicroUsd(model, {
        prompt_tokens: Number.NaN,
        completion_tokens: 10,
      })
    ).toBeNull();
  });
});
