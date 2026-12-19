import { describe, expect, it } from "vitest";
import {
  calculateOptimizationReport,
  computeBaseMonthlyCost,
  computePromptCachingSavings,
  METERLINE_DISCOUNT_RATE,
  optimizeWorkloadLine,
} from "@/lib/cost-engine";
import { getModelById, MODEL_CATALOG, ALL_PROVIDER_IDS } from "@/lib/pricing";
import { WorkloadLineInput } from "@/types/optimizer";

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
      modelId: "gpt-4o",
      requestsPerMonth: 500_000,
      avgInputTokens: 2_000,
      avgOutputTokens: 100,
      taskType: "classification",
      qualityRequirement: "cheapest",
      repeatedPrefixShare: 70,
      batchEligibleShare: 100,
    };

    const result = optimizeWorkloadLine(line);
    const oldModelOnlyCaching = computePromptCachingSavings(
      result.currentModel,
      line.requestsPerMonth,
      line.avgInputTokens,
      line.repeatedPrefixShare
    ).savings;

    // Crucial proof: caching lever on the optimized line must be FAR smaller than caching on replaced GPT-4o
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
    expect(result.recommendedModel.qualityTiers.code).toBe(3);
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
    if (!result.recommendedModel.supportsBatch) {
      expect(result.leverBreakdown.batch).toBe(0);
    } else {
      expect(result.leverBreakdown.batch).toBeGreaterThanOrEqual(0);
    }
    expect(result.optimizedListMonthlyCost).toBeGreaterThanOrEqual(0);
  });

  it("does not invent fake savings for an already-efficient small-model workload", () => {
    const line: WorkloadLineInput = {
      id: "line_lean",
      name: "Lean sentiment tagger",
      provider: "groq",
      modelId: "llama-3.1-8b-instant",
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
    expect(report.lines[0].leverBreakdown.downgrade).toBe(0);
    expect(report.lines[0].leverBreakdown.routing).toBe(0);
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
