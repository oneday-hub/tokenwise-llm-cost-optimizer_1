import { describe, expect, it } from "vitest";
import {
  calculateOptimizationReport,
  computeBaseMonthlyCost,
  computePromptCachingSavings,
  OptimizationInputError,
  selectCheapestEligibleModel,
  selectRoutingSmallModel,
  METERLINE_DISCOUNT_RATE,
  optimizeWorkloadLine,
} from "@/lib/cost-engine";
import {
  getModelById,
  getModelsByProvider,
  MODEL_CATALOG,
  ALL_PROVIDER_IDS,
} from "@/lib/pricing";
import { workloadLineSchema } from "@/lib/schemas";
import { WorkloadLineInput } from "@/types/optimizer";

function qualityTestLine(overrides: Partial<WorkloadLineInput> = {}): WorkloadLineInput {
  return {
    id: "quality-test-line",
    name: "Quality test workload",
    provider: "openai",
    modelId: "gpt-6.3-astra",
    requestsPerMonth: 20_000,
    avgInputTokens: 1_500,
    avgOutputTokens: 300,
    taskType: "code",
    qualityRequirement: "balanced",
    repeatedPrefixShare: 0,
    batchEligibleShare: 0,
    ...overrides,
  };
}

describe("Quality-constrained model selection", () => {
  it("rejects unknown model IDs instead of using the first catalog entry", () => {
    const line = qualityTestLine({ modelId: "not-in-catalog" });
    expect(() => optimizeWorkloadLine(line)).toThrow(OptimizationInputError);
    expect(() => optimizeWorkloadLine(line)).toThrow("Unknown model identifier: not-in-catalog");
    expect(workloadLineSchema.safeParse(line).success).toBe(false);
  });

  it("rejects provider/model mismatches in validation and calculation paths", () => {
    const line = qualityTestLine({ provider: "anthropic", modelId: "gpt-4o" });
    expect(workloadLineSchema.safeParse(line).success).toBe(false);
    expect(() => optimizeWorkloadLine(line)).toThrow("belongs to OpenAI");
  });

  it("returns no eligible model and preserves baseline cost when the eligible set is empty", () => {
    const current = getModelById("gpt-6-luna")!;
    expect(selectCheapestEligibleModel("code", 3, 20_000, 1_500, 300, [])).toBeNull();

    const result = optimizeWorkloadLine(
      qualityTestLine({ modelId: current.id, qualityRequirement: "frontier" }),
      []
    );
    expect(result.recommendedModel).toBeNull();
    expect(result.qualityStatus).toBe("no-qualifying-alternative");
    expect(result.currentModelMeetsRequirement).toBe(false);
    expect(result.optimizedListMonthlyCost).toBe(result.currentMonthlyCost);
    expect(result.leverBreakdown.downgrade).toBe(0);
    expect(result.leverBreakdown.routing).toBe(0);
    expect(result.leverBreakdown.caching).toBe(0);
    expect(result.leverBreakdown.batch).toBe(0);
    expect(result.oneSentenceReason).toContain("No qualifying alternative found.");
  });

  it("selects a more expensive model when the current model is below the quality floor", () => {
    const result = optimizeWorkloadLine(
      qualityTestLine({ modelId: "gpt-6-luna", qualityRequirement: "frontier" })
    );
    expect(result.currentModelMeetsRequirement).toBe(false);
    expect(result.qualityStatus).toBe("upgrade-required");
    expect(result.recommendedModel).not.toBeNull();
    expect(result.recommendedModel?.qualityTiers.code).toBeGreaterThanOrEqual(3);
    expect(result.monthlyCostIncrease).toBeGreaterThan(0);
    expect(result.waterfall[0].monthlyCostIncrease).toBeGreaterThan(0);
    expect(result.oneSentenceReason).toContain("below the modeled");
  });

  it("filters cheaper models below the minimum task-specific quality rank", () => {
    const current = getModelById("gpt-6-luna")!;
    const codeCandidate = selectCheapestEligibleModel("code", 2, 20_000, 1_500, 300, [current]);
    const classificationCandidate = selectCheapestEligibleModel(
      "classification",
      2,
      20_000,
      1_500,
      300,
      [current]
    );
    expect(codeCandidate).toBeNull();
    expect(classificationCandidate?.id).toBe("gpt-6-luna");
  });

  it("does not route code traffic to a small model below the selected floor", () => {
    expect(selectRoutingSmallModel("code", 2, 20_000, 1_500, 300)).toBeNull();
    const result = optimizeWorkloadLine(
      qualityTestLine({ modelId: "gpt-4.1", qualityRequirement: "balanced" })
    );
    expect(result.routingSmallModel).toBeNull();
    expect(result.routingEasyShare).toBe(0);
    expect(result.waterfall.find((step) => step.key === "routing")?.skippedReason).toContain(
      "No small model meets"
    );
  });

  it("excludes placements marked unverified from automatic quality recommendations", () => {
    const reviewRequired = getModelById("groq-gpt-oss-20b")!;
    expect(reviewRequired.qualityEvidence.code.status).toBe("unverified");
    expect(
      selectCheapestEligibleModel("code", 1, 20_000, 1_500, 300, [reviewRequired])
    ).toBeNull();
  });

  it("distinguishes unverified current-model quality from a quality-floor failure", () => {
    const result = optimizeWorkloadLine({
      id: "unverified-quality",
      name: "Groq classification workload",
      provider: "groq",
      modelId: "groq-gpt-oss-20b",
      requestsPerMonth: 30_000,
      avgInputTokens: 400,
      avgOutputTokens: 30,
      taskType: "classification",
      qualityRequirement: "cheapest",
      repeatedPrefixShare: 10,
      batchEligibleShare: 100,
    });

    expect(result.currentModelMeetsRequirement).toBeNull();
    expect(result.qualityStatus).toBe("quality-unverified");
    expect(result.recommendedModel).toBeNull();
    expect(result.oneSentenceReason).toContain("unverified");
    expect(result.oneSentenceReason).not.toContain("is below");
    expect(result.leverBreakdown.batch).toBeGreaterThan(0);
    expect(result.routingEasyShare).toBe(0);
  });

  it("keeps historical task-quality placement separate from deprecated availability", () => {
    const legacy = getModelById("gpt-4o")!;
    expect(legacy.availability).toBe("deprecated");
    expect(legacy.qualityEvidence.classification.status).toBe("heuristic");
    expect(
      selectCheapestEligibleModel("classification", 2, 20_000, 1_500, 300, [legacy])
    ).toBeNull();
  });

  it("exposes benchmark-informed coding evidence without treating it as an equivalence claim", () => {
    const astra = getModelById("gpt-6.3-astra")!;
    expect(astra.qualityEvidence.code.status).toBe("benchmark-informed");
    expect(astra.qualityEvidence.code.sourceUrls.length).toBeGreaterThan(0);
    expect(astra.qualityEvidence.chat.status).toBe("heuristic");
  });
});

describe("Pricing catalog integrity", () => {
  it("covers all 6 required providers with flagship, mid-tier, and smallest models", () => {
    for (const provider of ALL_PROVIDER_IDS) {
      const models = MODEL_CATALOG.filter((m) => m.provider === provider);
      expect(models.length, `provider ${provider} should have >=3 models`).toBeGreaterThanOrEqual(3);
      const tiers = new Set(models.map((m) => m.sizeTier));
      expect(tiers.has("flagship")).toBe(true);
      expect(tiers.has("mid-tier")).toBe(true);
      expect(tiers.has("smallest")).toBe(true);
    }
  });

  it("has source evidence for every price and explicit unknown values", () => {
    for (const model of MODEL_CATALOG) {
      expect(model.pricingUrl).toMatch(/^https:\/\//);
      expect(model.checkedDate).toBe("2026-12-20");
      if (model.pricingVerification === "unverified") {
        expect(model.inputPer1M).toBeNull();
        expect(model.outputPer1M).toBeNull();
      } else {
        expect(model.inputPer1M).not.toBeNull();
        expect(model.outputPer1M).not.toBeNull();
      }
    }
  });

  it("keeps maximum context separate from long-context price thresholds", () => {
    const astra = getModelById("gpt-6.3-astra")!;
    expect(astra.contextWindow).toBe(1_050_000);
    expect(astra.longContextPricing?.thresholdInputTokens).toBe(272_000);
    expect(astra.inputPer1M).toBe(8);
    expect(astra.longContextPricing?.inputPer1M).toBe(16);
  });

  it("maps internal DeepSeek IDs to actual provider API IDs", () => {
    expect(getModelById("deepseek-v4-pro")?.providerModelId).toBe("deepseek-v4-pro");
    expect(getModelById("deepseek-v4.1-flash")?.providerModelId).toBe("deepseek-flash");
    expect(getModelById("deepseek-v4.1-flash-offpeak")?.providerModelId).toBe("deepseek-flash");
  });

  it("keeps retired Groq models out of provider selection and recommendations", () => {
    const groqModels = getModelsByProvider("groq");
    expect(groqModels.some((model) => model.id === "llama-3.3-70b-versatile")).toBe(false);
    expect(groqModels.some((model) => model.id === "llama-3.1-8b-instant")).toBe(false);
    expect(groqModels.some((model) => model.id === "groq-gpt-oss-120b")).toBe(true);
    expect(groqModels.find((model) => model.id === "groq-gpt-oss-120b")?.recommendationStatus).toBe("review-required");
    expect(() =>
      computeBaseMonthlyCost(getModelById("llama-3.3-70b-versatile")!, 1, 100, 10)
    ).toThrow("unverified");

    const result = optimizeWorkloadLine({
      id: "line_retired_catalog_filter",
      name: "Legacy GPT baseline",
      provider: "openai",
      modelId: "gpt-4o",
      requestsPerMonth: 10_000,
      avgInputTokens: 1_000,
      avgOutputTokens: 100,
      taskType: "classification",
      qualityRequirement: "cheapest",
      repeatedPrefixShare: 0,
      batchEligibleShare: 0,
    });
    expect(result.recommendedModel?.availability).not.toBe("deprecated");
    expect(result.topThreeOptions.every((option) => option.model.availability !== "deprecated")).toBe(true);
    expect(result.topThreeOptions.every((option) => option.model.recommendationStatus === "eligible")).toBe(true);
  });
});

describe("computeBaseMonthlyCost", () => {
  it("calculates exact per-million token input and output costs", () => {
    const gpt4o = getModelById("gpt-4o")!;
    // 1M requests * (1000 input + 500 output) => 1000M input * $2.50 + 500M output * $10.00 = $7,500
    const res = computeBaseMonthlyCost(gpt4o, 1_000_000, 1_000, 500);
    expect(res.inputCost).toBeCloseTo(2500, 2);
    expect(res.outputCost).toBeCloseTo(5000, 2);
    expect(res.total).toBeCloseTo(7500, 2);
  });
});

describe("optimizeWorkloadLine — deterministic waterfall & non-double-counting", () => {
  it("never double-counts prompt caching savings on a model recommended for replacement", () => {
    const line: WorkloadLineInput = {
      id: "line_no_double_count",
      name: "Nightly ticket tagging",
      provider: "openai",
      modelId: "gpt-6.3-astra",
      requestsPerMonth: 500_000,
      avgInputTokens: 2_000,
      avgOutputTokens: 100,
      taskType: "classification",
      qualityRequirement: "cheapest",
      repeatedPrefixShare: 70,
      batchEligibleShare: 0,
    };

    const result = optimizeWorkloadLine(line);
    const oldModelOnlyCaching = computePromptCachingSavings(
      result.currentModel,
      line.requestsPerMonth,
      line.avgInputTokens,
      line.repeatedPrefixShare
    ).savings;

    // Caching is calculated on the recommended model, never the current Astra baseline.
    expect(result.leverBreakdown.downgrade).toBeGreaterThan(0);
    expect(result.leverBreakdown.caching).toBeLessThan(oldModelOnlyCaching);

    // Exact waterfall conservation: current - (downgrade + routing + caching + batch) == optimizedList
    const summedListSavings =
      result.leverBreakdown.downgrade +
      result.leverBreakdown.routing +
      result.leverBreakdown.caching +
      result.leverBreakdown.batch;

    expect(result.currentMonthlyCost - summedListSavings).toBeCloseTo(
      result.optimizedListMonthlyCost,
      1
    );
    expect(result.monthlyListSavings).toBeLessThanOrEqual(result.currentMonthlyCost);
  });

  it("respects 'must stay frontier' by keeping Tier 3 quality and disabling smart routing", () => {
    const line: WorkloadLineInput = {
      id: "line_frontier",
      name: "Critical PR review",
      provider: "openai",
      modelId: "gpt-6.3-astra",
      requestsPerMonth: 50_000,
      avgInputTokens: 4_000,
      avgOutputTokens: 800,
      taskType: "code",
      qualityRequirement: "frontier",
      repeatedPrefixShare: 40,
      batchEligibleShare: 0,
    };

    const result = optimizeWorkloadLine(line);
    expect(result.recommendedModel?.qualityTiers.code).toBe(3);
    expect(result.routingEasyShare).toBe(0);
    expect(result.leverBreakdown.routing).toBe(0);
    const routingStep = result.waterfall.find((w) => w.key === "routing")!;
    expect(routingStep.applied).toBe(false);
    expect(routingStep.skippedReason).toContain("Must stay frontier");
  });

  it("applies Anthropic cache-write overhead correctly and avoids negative caching savings", () => {
    const sonnet = getModelById("claude-sonnet-5-5")!;
    // Tiny prefix below threshold -> skipped ($0)
    const tooShort = computePromptCachingSavings(sonnet, 100_000, 300, 50);
    expect(tooShort.applied).toBe(false);
    expect(tooShort.savings).toBe(0);

    // Large prefix -> accounts for 5% cache write overhead at $2.50/1M and 95% reads at $0.10/1M
    const large = computePromptCachingSavings(sonnet, 100_000, 4_000, 50);
    expect(large.applied).toBe(true);
    // Total input = 400M tok, cached = 200M tok
    // Standard cached cost = 200 * $2.00 = $400
    // Blended cached rate = 0.95 * $0.10 + 0.05 * $2.50 = $0.22/1M -> $44
    // Expected savings = $356
    expect(large.savings).toBeCloseTo(356, 1);

    const oneHour = computePromptCachingSavings(sonnet, 100_000, 4_000, 50, {
      retention: "1h",
    });
    expect(oneHour.applied).toBe(true);
    expect(oneHour.savings).toBeCloseTo(341, 1);
    expect(oneHour.note).toContain("1h retention");
  });

  it("uses OpenAI published cache-write prices and long-context rates", () => {
    const astra = getModelById("gpt-6.3-astra")!;
    const shortCache = computePromptCachingSavings(astra, 20, 4_000, 50);
    const longCache = computePromptCachingSavings(astra, 100, 300_000, 50);
    expect(shortCache.applied).toBe(true);
    expect(shortCache.note).toContain("write $10/1M, read $0.4/1M");
    expect(longCache.applied).toBe(true);
    expect(longCache.note).toContain("write $20/1M, read $0.8/1M");
  });

  it("does not treat unknown cache-write pricing or minimums as free savings", () => {
    const sonnet = getModelById("claude-sonnet-5-5")!;
    const unknownWrite = computePromptCachingSavings(
      { ...sonnet, cacheWritePricing: "unknown", defaultCacheWriteRatio: 0.05 },
      100_000,
      4_000,
      50
    );
    expect(unknownWrite.applied).toBe(false);
    expect(unknownWrite.savings).toBe(0);
    expect(unknownWrite.note).toContain("Cache-write pricing is unavailable");

    const unknownFrequency = computePromptCachingSavings(
      { ...sonnet, defaultCacheWriteRatio: null },
      100_000,
      4_000,
      50
    );
    expect(unknownFrequency.applied).toBe(false);
    expect(unknownFrequency.note).toContain("Cache-write frequency is unknown");

    const belowOpenAiMinimum = computePromptCachingSavings(
      getModelById("gpt-6.3-astra")!,
      100,
      2_000,
      50
    );
    expect(belowOpenAiMinimum.savings).toBe(0);
    expect(belowOpenAiMinimum.note).toContain("minimum of 1024 tokens");
  });

  it("uses long-context input and output prices above the threshold", () => {
    const astra = getModelById("gpt-6.3-astra")!;
    expect(computeBaseMonthlyCost(astra, 1, 272_000, 1_000).total).toBeCloseTo(2.216, 3);
    expect(computeBaseMonthlyCost(astra, 1, 272_001, 1_000).total).toBeCloseTo(4.412016, 5);
    expect(astra.contextWindow).toBe(1_050_000);
  });

  it("applies zero batch discount on providers without a batch API (DeepSeek)", () => {
    const line: WorkloadLineInput = {
      id: "line_deepseek_batch",
      name: "DeepSeek async job",
      provider: "deepseek",
      modelId: "deepseek-v4.1-flash",
      requestsPerMonth: 200_000,
      avgInputTokens: 1_500,
      avgOutputTokens: 500,
      taskType: "code",
      qualityRequirement: "balanced",
      repeatedPrefixShare: 30,
      batchEligibleShare: 100,
    };

    const result = optimizeWorkloadLine(line);
    expect(getModelById("deepseek-v4.1-flash")?.batchStatus).toBe("unsupported");
    expect(getModelById("deepseek-v4.1-flash")?.batchDiscount).toBeNull();
    expect(result.optimizedListMonthlyCost).toBeGreaterThanOrEqual(0);
  });

  it("keeps Mistral cache savings on non-batch traffic to avoid double counting", () => {
    const line: WorkloadLineInput = {
      id: "line_batch_cache_split",
      name: "Async Mistral workload",
      provider: "mistral",
      modelId: "mistral-large-4",
      requestsPerMonth: 100_000,
      avgInputTokens: 4_000,
      avgOutputTokens: 400,
      taskType: "code",
      qualityRequirement: "balanced",
      repeatedPrefixShare: 50,
      batchEligibleShare: 50,
    };
    const mistralModel = getModelById("mistral-large-4");
    if (!mistralModel) throw new Error("Mistral Large 4 must exist in the model catalog.");
    const result = optimizeWorkloadLine(line, [mistralModel]);
    const recommendedModel = result.recommendedModel;
    expect(recommendedModel).not.toBeNull();
    if (!recommendedModel) throw new Error("Expected a quality-qualified model.");
    const expectedCache = computePromptCachingSavings(
      recommendedModel,
      line.requestsPerMonth * 0.5,
      line.avgInputTokens,
      line.repeatedPrefixShare
    ).savings;
    const expectedBatch = computeBaseMonthlyCost(
      recommendedModel,
      line.requestsPerMonth * 0.5,
      line.avgInputTokens,
      line.avgOutputTokens
    ).total * 0.5;

    expect(result.leverBreakdown.caching).toBeCloseTo(expectedCache, 2);
    expect(result.leverBreakdown.batch).toBeCloseTo(expectedBatch, 2);
    expect(result.currentMonthlyCost - result.leverBreakdown.downgrade - result.leverBreakdown.routing - result.leverBreakdown.caching - result.leverBreakdown.batch).toBeCloseTo(result.optimizedListMonthlyCost, 1);
  });

  it("keeps a small current Groq workload's estimate bounded while withholding candidates from auto-recommendations", () => {
    const line: WorkloadLineInput = {
      id: "line_lean",
      name: "Lean sentiment tagger",
      provider: "groq",
      modelId: "groq-gpt-oss-20b",
      requestsPerMonth: 30_000,
      avgInputTokens: 400,
      avgOutputTokens: 30,
      taskType: "classification",
      qualityRequirement: "cheapest",
      repeatedPrefixShare: 10,
      batchEligibleShare: 0,
    };

    const report = calculateOptimizationReport([line]);
    expect(report.savingsBand).toBe("minimal");
    expect(report.monthlyListSavings).toBeLessThan(50);
    expect(
      report.lines[0].topThreeOptions.every(
        (option) => option.model.recommendationStatus === "eligible"
      )
    ).toBe(true);
  });

  it("applies Meterline 20% committed capacity discount strictly on remaining post-lever list spend", () => {
    const line: WorkloadLineInput = {
      id: "line_meterline",
      name: "High-volume support bot",
      provider: "openai",
      modelId: "gpt-4o",
      requestsPerMonth: 250_000,
      avgInputTokens: 2_500,
      avgOutputTokens: 500,
      taskType: "chat",
      qualityRequirement: "balanced",
      repeatedPrefixShare: 60,
      batchEligibleShare: 0,
    };

    const report = calculateOptimizationReport([line]);
    expect(report.savingsBand).toBe("high");
    expect(report.meterlineDiscountMonthly).toBeCloseTo(
      report.optimizedListMonthlyCost * METERLINE_DISCOUNT_RATE,
      1
    );
    expect(report.optimizedWithMeterlineMonthlyCost).toBeCloseTo(
      report.optimizedListMonthlyCost * (1 - METERLINE_DISCOUNT_RATE),
      1
    );
  });

  it("returns up to 3 sorted model comparison options meeting the quality floor", () => {
    const line: WorkloadLineInput = {
      id: "line_top3",
      name: "RAG docs",
      provider: "anthropic",
      modelId: "claude-opus-5-5",
      requestsPerMonth: 80_000,
      avgInputTokens: 3_000,
      avgOutputTokens: 400,
      taskType: "rag",
      qualityRequirement: "balanced",
      repeatedPrefixShare: 45,
      batchEligibleShare: 0,
    };

    const result = optimizeWorkloadLine(line);
    expect(result.topThreeOptions).toHaveLength(3);
    for (const opt of result.topThreeOptions) {
      expect(opt.qualityRank).toBeGreaterThanOrEqual(2);
    }
    expect(result.topThreeOptions[0].estimatedMonthlyCost).toBeLessThanOrEqual(
      result.topThreeOptions[1].estimatedMonthlyCost
    );
    expect(result.topThreeOptions[1].estimatedMonthlyCost).toBeLessThanOrEqual(
      result.topThreeOptions[2].estimatedMonthlyCost
    );
  });

  it("aggregates multi-line reports accurately across lines", () => {
    const report = calculateOptimizationReport([
      {
        id: "l1",
        name: "Support chat",
        provider: "openai",
        modelId: "gpt-4o",
        requestsPerMonth: 100_000,
        avgInputTokens: 2_000,
        avgOutputTokens: 400,
        taskType: "chat",
        qualityRequirement: "balanced",
        repeatedPrefixShare: 50,
        batchEligibleShare: 0,
      },
      {
        id: "l2",
        name: "Nightly classifier",
        provider: "anthropic",
        modelId: "claude-opus-5-5",
        requestsPerMonth: 200_000,
        avgInputTokens: 800,
        avgOutputTokens: 60,
        taskType: "classification",
        qualityRequirement: "cheapest",
        repeatedPrefixShare: 30,
        batchEligibleShare: 100,
      },
    ]);

    expect(report.lines).toHaveLength(2);
    expect(report.totalRequestsPerMonth).toBe(300_000);
    expect(report.currentMonthlyCost).toBeCloseTo(
      report.lines[0].currentMonthlyCost + report.lines[1].currentMonthlyCost,
      1
    );
    expect(report.annualListSavings).toBeCloseTo(report.monthlyListSavings * 12, 1);
  });
});
