import {
  LeverStep,
  LineOptimizationResult,
  ModelComparisonOption,
  ModelSpec,
  OptimizationReport,
  QualityTierRank,
  CacheRetention,
  TaskType,
  WorkloadLineInput,
} from "@/types/optimizer";
import {
  getModelById,
  MODEL_CATALOG,
  QUALITY_RANK_LABELS,
  QUALITY_REQ_META,
  TASK_TYPE_META,
} from "@/lib/pricing";

export const METERLINE_DISCOUNT_RATE = 0.2; // Flat 20% committed-use discount

export interface TokenCostBreakdown {
  inputCost: number;
  outputCost: number;
  total: number;
}

export interface PromptCachingOptions {
  retention?: CacheRetention | null;
  cacheWriteRatio?: number | null;
  cacheStorageHoursPerWrite?: number | null;
}

function getEffectiveTokenPrices(model: ModelSpec, inputTokensPerRequest: number) {
  const longRates =
    model.longContextPricing &&
    inputTokensPerRequest > model.longContextPricing.thresholdInputTokens
      ? model.longContextPricing
      : undefined;
  return {
    inputPer1M: longRates ? longRates.inputPer1M : model.inputPer1M,
    outputPer1M: longRates ? longRates.outputPer1M : model.outputPer1M,
    cacheReadPer1M: longRates && longRates.cacheReadPer1M !== undefined
      ? longRates.cacheReadPer1M
      : model.cacheReadPer1M,
    cacheWriteRates: longRates?.cacheWriteRates
      ? longRates.cacheWriteRates
      : model.cacheWriteRates,
  };
}

/**
 * Pure deterministic monthly list-price cost for a workload on a given model,
 * before any routing, caching, batch, or committed-capacity discounts.
 */
export function computeBaseMonthlyCost(
  model: ModelSpec,
  requestsPerMonth: number,
  avgInputTokens: number,
  avgOutputTokens: number
): TokenCostBreakdown {
  const inputTokensM = (requestsPerMonth * avgInputTokens) / 1_000_000;
  const outputTokensM = (requestsPerMonth * avgOutputTokens) / 1_000_000;
  const prices = getEffectiveTokenPrices(model, avgInputTokens);
  if (
    model.pricingVerification !== "verified" ||
    prices.inputPer1M === null ||
    prices.outputPer1M === null
  ) {
    throw new Error(`Pricing for ${model.name} is unverified; a cost estimate cannot be calculated.`);
  }
  const inputCost = inputTokensM * prices.inputPer1M;
  const outputCost = outputTokensM * prices.outputPer1M;
  return {
    inputCost,
    outputCost,
    total: inputCost + outputCost,
  };
}

/**
 * Compute prompt caching savings ONLY on the repeated prefix share of input tokens,
 * accounting for provider-specific cache read AND cache write pricing (e.g., Anthropic 1.25x write).
 * Never returns negative savings: if cache writes exceed reads, caching is skipped ($0 saved).
 */
export function computePromptCachingSavings(
  model: ModelSpec,
  requestsPerMonth: number,
  avgInputTokens: number,
  repeatedPrefixPct: number,
  options: PromptCachingOptions = {}
): { savings: number; effectiveInputCostAfterCache: number; applied: boolean; note: string } {
  const prefixRatio = clamp(repeatedPrefixPct / 100, 0, 0.95);
  const rates = getEffectiveTokenPrices(model, avgInputTokens);
  const inputPrice = rates.inputPer1M;
  const standardInputCost =
    inputPrice === null ? 0 : (requestsPerMonth * avgInputTokens * inputPrice) / 1_000_000;
  const unchanged = (note: string) => ({
    savings: 0,
    effectiveInputCostAfterCache: standardInputCost,
    applied: false,
    note,
  });

  if (inputPrice === null || model.pricingVerification !== "verified") {
    return unchanged("Input pricing is unverified; caching savings were not estimated.");
  }
  if (model.cacheStatus !== "supported") {
    return unchanged(
      model.cacheStatus === "unsupported"
        ? `${model.name} does not support prompt caching.`
        : `Prompt caching support for ${model.name} is unverified.`
    );
  }
  if (prefixRatio <= 0) return unchanged("No repeated prefix was entered.");
  if (model.cacheMinPrefixTokens === null) {
    return unchanged(
      "The provider's minimum cacheable prefix length is unknown, so no cache savings were estimated."
    );
  }

  const prefixTokensPerRequest = avgInputTokens * prefixRatio;
  if (prefixTokensPerRequest < model.cacheMinPrefixTokens) {
    return unchanged(
      `Repeated prefix (~${Math.round(prefixTokensPerRequest)} tokens) is below the provider minimum of ${model.cacheMinPrefixTokens} tokens.`
    );
  }
  if (rates.cacheReadPer1M === null) {
    return unchanged("Cache-read pricing is unavailable; no cache savings were estimated.");
  }
  if (
    model.cacheWritePricing === "unsupported" ||
    model.cacheWritePricing === "unknown"
  ) {
    return unchanged("Cache-write pricing is unavailable; no cache savings were estimated.");
  }

  const writeRatioInput =
    options.cacheWriteRatio === undefined
      ? model.defaultCacheWriteRatio
      : options.cacheWriteRatio;
  if (writeRatioInput === null || writeRatioInput === undefined) {
    return unchanged(
      "Cache-write frequency is unknown. This estimate needs observed cache usage or an explicit write-frequency assumption."
    );
  }
  const requestedWriteRatio = clamp(writeRatioInput, 0, 1);
  if (requestedWriteRatio >= 1) {
    return unchanged(
      "The selected cache scenario has no cache reads, so it produces no caching savings."
    );
  }

  // At low request volumes, model at least one cache write rather than a fraction of a write.
  const writeRatio =
    requestsPerMonth > 0
      ? Math.min(1, Math.ceil(requestedWriteRatio * requestsPerMonth) / requestsPerMonth)
      : 1;
  const retention = options.retention ?? model.cacheDefaultRetention;
  let writePrice: number | null = null;
  if (model.cacheWritePricing === "standard-input") {
    writePrice = inputPrice;
  } else if (model.cacheWritePricing === "published-rate" && retention) {
    writePrice =
      rates.cacheWriteRates.find((rate) => rate.retention === retention)?.pricePer1M ??
      null;
  }
  if (writePrice === null) {
    return unchanged(
      "A verified cache-write rate for the selected retention period is unavailable."
    );
  }

  let storageCostPer1MWrittenTokens = 0;
  if (model.cacheStorageStatus === "unknown") {
    return unchanged("Cache storage pricing is unverified; no cache savings were estimated.");
  }
  if (model.cacheStorageStatus === "priced") {
    const storageHours =
      options.cacheStorageHoursPerWrite ?? model.cacheStorageHoursPerWrite;
    if (
      model.cacheStoragePer1MTokenHour === null ||
      storageHours === null ||
      storageHours === undefined
    ) {
      return unchanged(
        "Cache storage is billed by duration, but no verified retention duration was supplied."
      );
    }
    storageCostPer1MWrittenTokens =
      model.cacheStoragePer1MTokenHour * storageHours;
  }

  const totalInputTokensM = (requestsPerMonth * avgInputTokens) / 1_000_000;
  const cachedTokensM = totalInputTokensM * prefixRatio;
  const uncachedTokensM = totalInputTokensM - cachedTokensM;
  const cachedRate =
    (1 - writeRatio) * rates.cacheReadPer1M +
    writeRatio * (writePrice + storageCostPer1MWrittenTokens);
  const costWithCaching =
    uncachedTokensM * inputPrice + cachedTokensM * cachedRate;
  const savings = Math.max(0, standardInputCost - costWithCaching);
  if (savings < 0.01) {
    return unchanged(
      "The selected cache-write and retention assumptions do not produce a material cost reduction."
    );
  }

  const storageNote =
    model.cacheStorageStatus === "priced"
      ? `, plus ${options.cacheStorageHoursPerWrite ?? model.cacheStorageHoursPerWrite} hour(s) of storage per write`
      : "";
  return {
    savings,
    effectiveInputCostAfterCache: costWithCaching,
    applied: true,
    note: `Scenario assumes ${Math.round((1 - writeRatio) * 100)}% cache reads and ${Math.round(writeRatio * 100)}% cache writes${retention ? ` with ${retention} retention` : ""}; write $${writePrice}/1M, read $${rates.cacheReadPer1M}/1M${storageNote}. Actual cache-hit rates vary; confirm against provider usage data.`,
  };
}

/**
 * Find the cheapest model in the catalog whose quality rank for the task meets
 * the user's minimum quality requirement.
 */
export function selectCheapestEligibleModel(
  taskType: TaskType,
  minRank: QualityTierRank,
  requestsPerMonth: number,
  avgInputTokens: number,
  avgOutputTokens: number
): ModelSpec {
  const currentModels = getOptimizableModels();
  const eligible = currentModels.filter((m) => m.qualityTiers[taskType] >= minRank);
  const pool = eligible.length > 0 ? eligible : currentModels;

  return [...pool].sort((a, b) => {
    const costA = computeBaseMonthlyCost(a, requestsPerMonth, avgInputTokens, avgOutputTokens).total;
    const costB = computeBaseMonthlyCost(b, requestsPerMonth, avgInputTokens, avgOutputTokens).total;
    if (costA !== costB) return costA - costB;
    return b.qualityTiers[taskType] - a.qualityTiers[taskType];
  })[0];
}

/**
 * Select the cheapest small/fast routing target (Tier 1 or smallest tier) for easy requests.
 */
function selectRoutingSmallModel(
  requestsPerMonth: number,
  avgInputTokens: number,
  avgOutputTokens: number
): ModelSpec {
  return [...getOptimizableModels()].sort((a, b) => {
    const costA = computeBaseMonthlyCost(a, requestsPerMonth, avgInputTokens, avgOutputTokens).total;
    const costB = computeBaseMonthlyCost(b, requestsPerMonth, avgInputTokens, avgOutputTokens).total;
    return costA - costB;
  })[0];
}

function getOptimizableModels(): ModelSpec[] {
  return MODEL_CATALOG.filter(
    (model) =>
      model.availability === "active" &&
      model.pricingVerification === "verified" &&
      model.recommendationStatus === "eligible" &&
      model.inputPer1M !== null &&
      model.outputPer1M !== null
  );
}

function buildTradeoffNote(
  candidate: ModelSpec,
  current: ModelSpec,
  recommended: ModelSpec,
  taskType: TaskType
): string {
  const rank = candidate.qualityTiers[taskType];
  const currentRank = current.qualityTiers[taskType];

  if (candidate.id === current.id) {
    return "Your current baseline model; zero migration effort.";
  }
  if (candidate.id === recommended.id && rank >= currentRank) {
    return `Matches quality tier (${QUALITY_RANK_LABELS[rank]}) at substantially lower token cost.`;
  }
  if (rank < currentRank) {
    return `Drops from Tier ${currentRank} to Tier ${rank}; validate on a 50-example eval set before full rollout.`;
  }
  if (candidate.provider === "deepseek") {
    return "Aggressive pricing; note peak/off-peak UTC windows and no batch API.";
  }
  if (candidate.provider === "groq") {
    return "Open-weight LPU inference with ultra-low latency; verify structured output accuracy on your prompts.";
  }
  if (candidate.cacheStatus === "supported" && candidate.batchStatus === "supported") {
    return "Supports both prompt caching and 50% async batch pricing for additional compounding savings.";
  }
  return `${candidate.providerLabel} alternative meeting quality bar with clear unit economics.`;
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/**
 * Core deterministic optimization for a single workload line.
 *
 * STRICT NON-DOUBLE-COUNTING WATERFALL ORDER:
 * 1. Model downgrade: Replace current model with cheapest model meeting quality tier.
 *    (If current model is already cheaper or equal, keep current model — $0 downgrade savings.)
 * 2. Smart routing: Route the task's assumed easy-request share to the cheapest small model,
 *    ONLY if the user did NOT lock "must stay frontier" AND the small model is strictly cheaper
 *    than the post-downgrade recommended model. Savings apply only to the routed share.
 * 3. Prompt caching: Computed ONLY on the **remaining non-routed traffic on the target model**,
 *    using the target model's real cache write/read rates (plus cached share on routed small model
 *    if it supports caching). NEVER calculated on the old expensive model!
 * 4. Batch pricing: Applied to the batch-eligible share of the **post-downgrade, post-routing,
 *    post-caching** cost, respecting whether each provider stacks batch on cached reads or only
 *    discounts standard uncached/output tokens.
 * 5. Committed capacity (Meterline): Flat 20% off the remaining post-lever list-price spend.
 *    Reported separately from self-serve list-price savings so users can audit both numbers.
 */
export function optimizeWorkloadLine(line: WorkloadLineInput): LineOptimizationResult {
  const currentModel = getModelById(line.modelId) ?? MODEL_CATALOG[0];
  const taskMeta = TASK_TYPE_META[line.taskType];
  const reqMeta = QUALITY_REQ_META[line.qualityRequirement];

  const requests = Math.max(1, line.requestsPerMonth);
  const inputTokens = Math.max(1, line.avgInputTokens);
  const outputTokens = Math.max(0, line.avgOutputTokens);
  const prefixPct = clamp(line.repeatedPrefixShare, 0, 95);
  const batchPct = clamp(line.batchEligibleShare, 0, 100);

  const currentBase = computeBaseMonthlyCost(currentModel, requests, inputTokens, outputTokens);
  const currentMonthlyCost = currentBase.total;

  // --- Step 1: Model downgrade ---
  const cheapestEligible = selectCheapestEligibleModel(
    line.taskType,
    reqMeta.minRank,
    requests,
    inputTokens,
    outputTokens
  );
  const cheapestEligibleCost = computeBaseMonthlyCost(
    cheapestEligible,
    requests,
    inputTokens,
    outputTokens
  ).total;

  const shouldDowngrade = cheapestEligibleCost < currentMonthlyCost - 0.01;
  const recommendedModel = shouldDowngrade ? cheapestEligible : currentModel;
  const postDowngradeCost = shouldDowngrade ? cheapestEligibleCost : currentMonthlyCost;
  const downgradeSavings = Math.max(0, currentMonthlyCost - postDowngradeCost);

  const waterfall: LeverStep[] = [
    {
      key: "downgrade",
      label: "Model right-sizing",
      description: shouldDowngrade
        ? `Switch from ${currentModel.name} to ${recommendedModel.name}`
        : `Keep ${currentModel.name} (already cheapest meeting ${reqMeta.shortLabel} tier)`,
      monthlySavings: roundMoney(downgradeSavings),
      costAfterStep: roundMoney(postDowngradeCost),
      applied: shouldDowngrade,
      skippedReason: shouldDowngrade
        ? undefined
        : `No lower-cost model meets the "${reqMeta.label}" quality floor for ${taskMeta.shortLabel}.`,
    },
  ];

  // --- Step 2: Smart routing (applied to post-downgrade model) ---
  const candidateSmall = selectRoutingSmallModel(requests, inputTokens, outputTokens);
  const smallBaseCost = computeBaseMonthlyCost(candidateSmall, requests, inputTokens, outputTokens).total;
  const canRoute =
    line.qualityRequirement !== "frontier" &&
    candidateSmall.id !== recommendedModel.id &&
    smallBaseCost < postDowngradeCost - 0.01;

  const routingEasyShare = canRoute ? taskMeta.defaultRoutingShare : 0;
  const primaryShare = 1 - routingEasyShare;

  const routedRequests = requests * routingEasyShare;
  const primaryRequests = requests * primaryShare;

  const routingSavings = canRoute
    ? Math.max(0, postDowngradeCost - (primaryShare * postDowngradeCost + routingEasyShare * smallBaseCost))
    : 0;
  const postRoutingCost = Math.max(0, postDowngradeCost - routingSavings);

  waterfall.push({
    key: "routing",
    label: "Smart routing",
    description: canRoute
      ? `Route ${Math.round(routingEasyShare * 100)}% easy ${taskMeta.shortLabel.toLowerCase()} calls to ${candidateSmall.name}`
      : "No routing split applied",
    monthlySavings: roundMoney(routingSavings),
    costAfterStep: roundMoney(postRoutingCost),
    applied: canRoute && routingSavings >= 0.01,
    skippedReason:
      line.qualityRequirement === "frontier"
        ? `Disabled because you marked quality as "Must stay frontier".`
        : !canRoute
          ? `${recommendedModel.name} is already at or below the cheapest routing target cost.`
          : undefined,
    assumptions: canRoute ? taskMeta.routingRationale : undefined,
  });

  // --- Step 3: Prompt caching on eligible requests only ---
  const batchRatio = batchPct / 100;
  const hasPublishedBatch = (model: ModelSpec) =>
    model.batchStatus === "supported" &&
    model.batchDiscount !== null &&
    model.batchDiscount > 0;
  const cacheRequestsFor = (model: ModelSpec, modelRequests: number) =>
    hasPublishedBatch(model) && model.batchCachePolicy !== "stacks"
      ? modelRequests * (1 - batchRatio)
      : modelRequests;

  const primaryCache = computePromptCachingSavings(
    recommendedModel,
    cacheRequestsFor(recommendedModel, primaryRequests),
    inputTokens,
    prefixPct
  );
  const routedCache =
    canRoute && routedRequests > 0
      ? computePromptCachingSavings(
          candidateSmall,
          cacheRequestsFor(candidateSmall, routedRequests),
          inputTokens,
          prefixPct
        )
      : { savings: 0, effectiveInputCostAfterCache: 0, applied: false, note: "" };

  const cachingSavings = Math.max(0, primaryCache.savings + routedCache.savings);
  const postCachingCost = Math.max(0, postRoutingCost - cachingSavings);
  const cachingApplied = cachingSavings >= 0.01;
  const cacheNotes = [primaryCache.note, routedCache.note].filter(Boolean).join(" ");

  waterfall.push({
    key: "caching",
    label: "Prompt caching",
    description: cachingApplied
      ? `Cache ${Math.round(prefixPct)}% repeated prefix on ${recommendedModel.name}${canRoute ? " + routed tier" : ""}`
      : "No prompt caching savings applied",
    monthlySavings: roundMoney(cachingSavings),
    costAfterStep: roundMoney(postCachingCost),
    applied: cachingApplied,
    skippedReason: cachingApplied ? undefined : cacheNotes || "Caching is unavailable for the selected pricing conditions.",
    assumptions: cachingApplied
      ? `Cache savings apply only to the modeled non-batch requests where cache and batch do not stack. ${cacheNotes}`
      : undefined,
  });

  // --- Step 4: Batch pricing without overlapping non-stacking cache savings ---
  let batchSavings = 0;
  const modelTraffic = [
    { model: recommendedModel, requests: primaryRequests },
    ...(canRoute ? [{ model: candidateSmall, requests: routedRequests }] : []),
  ];

  if (batchRatio > 0) {
    for (const { model, requests: modelRequests } of modelTraffic) {
      if (!hasPublishedBatch(model)) continue;
      const batchRequests = modelRequests * batchRatio;
      const batchBaseCost = computeBaseMonthlyCost(
        model,
        batchRequests,
        inputTokens,
        outputTokens
      ).total;
      if (model.batchCachePolicy === "stacks") {
        const batchCache = computePromptCachingSavings(
          model,
          batchRequests,
          inputTokens,
          prefixPct
        );
        const postCacheBatchCost = Math.max(0, batchBaseCost - batchCache.savings);
        batchSavings += postCacheBatchCost * model.batchDiscount!;
      } else {
        // Unknown and non-stacking policies use disjoint request groups conservatively.
        batchSavings += batchBaseCost * model.batchDiscount!;
      }
    }
  }

  batchSavings = Math.min(postCachingCost, Math.max(0, batchSavings));
  const optimizedListMonthlyCost = Math.max(0, postCachingCost - batchSavings);
  const batchApplied = batchSavings >= 0.01;
  const anyBatchSupported = modelTraffic.some(({ model }) => hasPublishedBatch(model));
  const batchNotes = modelTraffic
    .filter(({ model }) => hasPublishedBatch(model))
    .map(({ model }) =>
      model.batchCachePolicy === "stacks"
        ? `${model.name}: batch discount stacks with caching.`
        : `${model.name}: batch and cache are modeled on separate requests because stacking is not verified.`
    )
    .join(" ");

  waterfall.push({
    key: "batch",
    label: "Batch API (24h)",
    description: batchApplied
      ? `Move ${Math.round(batchPct)}% async traffic to Batch API`
      : "No batch savings applied",
    monthlySavings: roundMoney(batchSavings),
    costAfterStep: roundMoney(optimizedListMonthlyCost),
    applied: batchApplied,
    skippedReason:
      batchPct <= 0
        ? "0% of traffic marked as eligible for an async processing window."
        : !anyBatchSupported
          ? modelTraffic.some(({ model }) => model.batchStatus === "unknown")
            ? "Batch availability or discount is unverified for the selected model."
            : "The selected models do not publish a Batch API discount."
          : undefined,
    assumptions: batchApplied ? batchNotes : undefined,
  });

  // --- Step 5: Meterline committed capacity (flat 20% off remaining list-price spend) ---
  const meterlineDiscountMonthly = Math.max(0, optimizedListMonthlyCost * METERLINE_DISCOUNT_RATE);
  const optimizedWithMeterlineMonthlyCost = Math.max(0, optimizedListMonthlyCost - meterlineDiscountMonthly);

  waterfall.push({
    key: "committed",
    label: "Committed capacity (Meterline)",
    description: "Assumed flat 20% off remaining list-price spend",
    monthlySavings: roundMoney(meterlineDiscountMonthly),
    costAfterStep: roundMoney(optimizedWithMeterlineMonthlyCost),
    applied: meterlineDiscountMonthly >= 0.01,
    assumptions:
      "Flat 20% committed-use discount applied after all self-serve levers, reported separately so you can compare list-price vs committed savings.",
  });

  // Totals
  const monthlyListSavings = Math.max(0, currentMonthlyCost - optimizedListMonthlyCost);
  const monthlyTotalSavingsWithMeterline = Math.max(0, currentMonthlyCost - optimizedWithMeterlineMonthlyCost);
  const savingsPercentList = currentMonthlyCost > 0 ? (monthlyListSavings / currentMonthlyCost) * 100 : 0;
  const savingsPercentWithMeterline =
    currentMonthlyCost > 0 ? (monthlyTotalSavingsWithMeterline / currentMonthlyCost) * 100 : 0;

  // Top 3 model options meeting quality requirement (plus current if not already in top 3? Keep cheapest 3 meeting req!)
  const eligibleModels = getOptimizableModels()
    .filter((m) => m.qualityTiers[line.taskType] >= reqMeta.minRank)
    .map((model) => {
      const cost = computeBaseMonthlyCost(model, requests, inputTokens, outputTokens).total;
      const savingsVsCurrent = currentMonthlyCost - cost;
      const savingsPercent = currentMonthlyCost > 0 ? (savingsVsCurrent / currentMonthlyCost) * 100 : 0;
      const rank = model.qualityTiers[line.taskType];
      return {
        model,
        estimatedMonthlyCost: roundMoney(cost),
        savingsVsCurrent: roundMoney(savingsVsCurrent),
        savingsPercent: Math.round(savingsPercent * 10) / 10,
        qualityRank: rank,
        qualityLabel: QUALITY_RANK_LABELS[rank],
        meetsRequirement: true,
        tradeoff: buildTradeoffNote(model, currentModel, recommendedModel, line.taskType),
        isCurrent: model.id === currentModel.id,
        isRecommended: model.id === recommendedModel.id,
      } satisfies ModelComparisonOption;
    })
    .sort((a, b) => a.estimatedMonthlyCost - b.estimatedMonthlyCost);

  const topThreeOptions = eligibleModels.slice(0, 3);

  // One-sentence human-readable summary
  const oneSentenceReason = buildOneSentenceReason({
    currentModel,
    recommendedModel,
    shouldDowngrade,
    canRoute,
    candidateSmall,
    routingEasyShare,
    cachingApplied,
    batchApplied,
    monthlyListSavings,
    currentMonthlyCost,
    reqLabel: reqMeta.label,
    taskLabel: taskMeta.shortLabel,
  });

  return {
    lineId: line.id,
    lineName: line.name,
    taskType: line.taskType,
    qualityRequirement: line.qualityRequirement,
    requestsPerMonth: requests,
    avgInputTokens: inputTokens,
    avgOutputTokens: outputTokens,
    repeatedPrefixShare: prefixPct,
    batchEligibleShare: batchPct,
    currentModel,
    recommendedModel,
    routingSmallModel: canRoute ? candidateSmall : null,
    routingEasyShare,
    routingRationale: canRoute ? taskMeta.routingRationale : "Routing skipped.",
    currentMonthlyCost: roundMoney(currentMonthlyCost),
    optimizedListMonthlyCost: roundMoney(optimizedListMonthlyCost),
    meterlineDiscountMonthly: roundMoney(meterlineDiscountMonthly),
    optimizedWithMeterlineMonthlyCost: roundMoney(optimizedWithMeterlineMonthlyCost),
    monthlyListSavings: roundMoney(monthlyListSavings),
    monthlyTotalSavingsWithMeterline: roundMoney(monthlyTotalSavingsWithMeterline),
    savingsPercentList: Math.round(savingsPercentList * 10) / 10,
    savingsPercentWithMeterline: Math.round(savingsPercentWithMeterline * 10) / 10,
    annualListSavings: roundMoney(monthlyListSavings * 12),
    annualTotalSavingsWithMeterline: roundMoney(monthlyTotalSavingsWithMeterline * 12),
    leverBreakdown: {
      downgrade: roundMoney(downgradeSavings),
      routing: roundMoney(routingSavings),
      caching: roundMoney(cachingSavings),
      batch: roundMoney(batchSavings),
      committed: roundMoney(meterlineDiscountMonthly),
    },
    waterfall,
    oneSentenceReason,
    topThreeOptions,
  };
}

function buildOneSentenceReason(params: {
  currentModel: ModelSpec;
  recommendedModel: ModelSpec;
  shouldDowngrade: boolean;
  canRoute: boolean;
  candidateSmall: ModelSpec;
  routingEasyShare: number;
  cachingApplied: boolean;
  batchApplied: boolean;
  monthlyListSavings: number;
  currentMonthlyCost: number;
  reqLabel: string;
  taskLabel: string;
}): string {
  const pct =
    params.currentMonthlyCost > 0
      ? Math.round((params.monthlyListSavings / params.currentMonthlyCost) * 100)
      : 0;

  if (params.monthlyListSavings < 1) {
    return `${params.currentModel.name} is already the lowest-cost eligible option for this ${params.taskLabel.toLowerCase()} workload under "${params.reqLabel}".`;
  }

  const actions: string[] = [];
  if (params.shouldDowngrade) {
    actions.push(`moving to ${params.recommendedModel.name}`);
  }
  if (params.canRoute) {
    actions.push(`routing ${Math.round(params.routingEasyShare * 100)}% of easy calls to ${params.candidateSmall.name}`);
  }
  if (params.cachingApplied) {
    actions.push("caching the repeated prefix");
  }
  if (params.batchApplied) {
    actions.push("using the 24h Batch API");
  }

  const actionText =
    actions.length === 1
      ? actions[0]
      : actions.length === 2
        ? `${actions[0]} and ${actions[1]}`
        : `${actions.slice(0, -1).join(", ")}, and ${actions[actions.length - 1]}`;

  return `Cuts list-price spend by ${pct}% by ${actionText} while meeting your "${params.reqLabel}" quality floor.`;
}

export const LEVER_ORDER_EXPLANATION: string[] = [
  "1. Model right-sizing — Swap to the cheapest model that meets your quality tier first so every downstream lever is priced against the target model, never the replaced one.",
  "2. Smart routing — Send the assumed easy-request share (varies by task type) to the cheapest utility model; disabled if you require frontier quality.",
  "3. Prompt caching — Apply real provider cache read and write pricing strictly to the remaining repeated-prefix input tokens on the target model(s).",
  "4. Batch API (24h) — Discount the batch-eligible share of remaining post-cache spend (non-stacking providers only discount output + uncached input).",
  "5. Committed capacity (Meterline) — Assumed flat 20% off the final post-lever list-price spend, shown separately so self-serve savings stay transparent.",
];

export function calculateOptimizationReport(lines: WorkloadLineInput[]): OptimizationReport {
  const lineResults = lines.map(optimizeWorkloadLine);

  const currentMonthlyCost = roundMoney(lineResults.reduce((sum, l) => sum + l.currentMonthlyCost, 0));
  const optimizedListMonthlyCost = roundMoney(
    lineResults.reduce((sum, l) => sum + l.optimizedListMonthlyCost, 0)
  );
  const meterlineDiscountMonthly = roundMoney(
    lineResults.reduce((sum, l) => sum + l.meterlineDiscountMonthly, 0)
  );
  const optimizedWithMeterlineMonthlyCost = roundMoney(
    lineResults.reduce((sum, l) => sum + l.optimizedWithMeterlineMonthlyCost, 0)
  );

  const monthlyListSavings = roundMoney(Math.max(0, currentMonthlyCost - optimizedListMonthlyCost));
  const monthlyTotalSavingsWithMeterline = roundMoney(
    Math.max(0, currentMonthlyCost - optimizedWithMeterlineMonthlyCost)
  );

  const leverTotals = {
    downgrade: roundMoney(lineResults.reduce((sum, l) => sum + l.leverBreakdown.downgrade, 0)),
    routing: roundMoney(lineResults.reduce((sum, l) => sum + l.leverBreakdown.routing, 0)),
    caching: roundMoney(lineResults.reduce((sum, l) => sum + l.leverBreakdown.caching, 0)),
    batch: roundMoney(lineResults.reduce((sum, l) => sum + l.leverBreakdown.batch, 0)),
    committed: roundMoney(lineResults.reduce((sum, l) => sum + l.leverBreakdown.committed, 0)),
  };

  const totalRequestsPerMonth = lineResults.reduce((sum, l) => sum + l.requestsPerMonth, 0);
  const totalMonthlyTokens = lineResults.reduce(
    (sum, l) => sum + l.requestsPerMonth * (l.avgInputTokens + l.avgOutputTokens),
    0
  );

  const savingsPercentList =
    currentMonthlyCost > 0 ? Math.round((monthlyListSavings / currentMonthlyCost) * 1000) / 10 : 0;
  const savingsPercentWithMeterline =
    currentMonthlyCost > 0
      ? Math.round((monthlyTotalSavingsWithMeterline / currentMonthlyCost) * 1000) / 10
      : 0;

  // Thresholds from spec: > $1,000/mo high, < $50/mo minimal (honest state)
  const savingsBand: "high" | "moderate" | "minimal" =
    monthlyListSavings >= 1000 ? "high" : monthlyListSavings < 50 ? "minimal" : "moderate";

  return {
    generatedAt: new Date().toISOString(),
    totalRequestsPerMonth,
    totalMonthlyTokens,
    currentMonthlyCost,
    optimizedListMonthlyCost,
    meterlineDiscountMonthly,
    optimizedWithMeterlineMonthlyCost,
    monthlyListSavings,
    monthlyTotalSavingsWithMeterline,
    annualListSavings: roundMoney(monthlyListSavings * 12),
    annualTotalSavingsWithMeterline: roundMoney(monthlyTotalSavingsWithMeterline * 12),
    savingsPercentList,
    savingsPercentWithMeterline,
    leverTotals,
    leverOrderExplanation: LEVER_ORDER_EXPLANATION,
    meterlineDiscountRate: METERLINE_DISCOUNT_RATE,
    savingsBand,
    lines: lineResults,
  };
}
