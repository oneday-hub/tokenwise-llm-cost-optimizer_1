export type ProviderId =
  | "openai"
  | "anthropic"
  | "google"
  | "mistral"
  | "deepseek"
  | "groq";

export type ModelSizeTier = "flagship" | "mid-tier" | "smallest";

export type TaskType =
  | "chat"
  | "classification"
  | "summarisation"
  | "code"
  | "rag"
  | "agentic";

export type QualityRequirement = "frontier" | "balanced" | "cheapest";

/**
 * Quality rank assigned per task type (higher = stronger capability for that task).
 * 3 = Frontier, 2 = Balanced / Production Good-Enough, 1 = Fast / Small Utility
 */
export type QualityTierRank = 1 | 2 | 3;
export type QualityEvidenceStatus = "benchmark-informed" | "heuristic" | "unverified";

export interface TaskQualityEvidence {
  status: QualityEvidenceStatus;
  sourceUrls: string[];
  note: string;
}

export type ModelAvailability = "active" | "preview" | "deprecated";
export type PricingVerification = "verified" | "unverified";
export type CapabilityStatus = "supported" | "unsupported" | "unknown";
export type RecommendationStatus = "eligible" | "review-required";
export type CacheRetention = "5m" | "30m" | "1h" | "12h" | "automatic";

export interface CacheWriteRate {
  retention: CacheRetention;
  /** Total cache-write rate per 1M tokens; null means use the stated pricing status. */
  pricePer1M: number | null;
}

export interface LongContextPricing {
  /** Above this per-request input count, these rates apply to the entire request. */
  thresholdInputTokens: number;
  inputPer1M: number | null;
  outputPer1M: number | null;
  cacheReadPer1M: number | null;
  cacheWriteRates?: CacheWriteRate[];
}

export interface ModelSpec {
  id: string;
  /** The identifier accepted by the provider API (distinct from TokenWise's id). */
  providerModelId: string;
  provider: ProviderId;
  providerLabel: string;
  name: string;
  sizeTier: ModelSizeTier;
  availability: ModelAvailability;
  pricingVerification: PricingVerification;
  /** Review-required candidates remain selectable but are withheld from auto-recommendations. */
  recommendationStatus: RecommendationStatus;
  currency: "USD";
  priceUnit: "per-1m-tokens";
  contextWindow: number | null;
  inputPer1M: number | null;
  outputPer1M: number | null;
  longContextPricing?: LongContextPricing;
  cacheStatus: CapabilityStatus;
  cacheMinPrefixTokens: number | null;
  cacheReadPer1M: number | null;
  /** "standard-input" means a cache miss/write is billed at regular input price. */
  cacheWritePricing: "published-rate" | "standard-input" | "unknown" | "unsupported";
  cacheWriteRates: CacheWriteRate[];
  cacheDefaultRetention: CacheRetention | null;
  /** Scenario assumption: fraction of repeated-prefix token volume rewritten. */
  defaultCacheWriteRatio: number | null;
  cacheStorageStatus: "none" | "priced" | "unknown";
  /** USD per 1M cached tokens per hour, if the provider charges storage. */
  cacheStoragePer1MTokenHour: number | null;
  /** Required to estimate billed storage; null means unavailable in current inputs. */
  cacheStorageHoursPerWrite: number | null;
  batchStatus: CapabilityStatus;
  /** Discount fraction (0..1) for supported async batch requests. */
  batchDiscount: number | null;
  /** Whether cache pricing can be combined with batch pricing. */
  batchCachePolicy: "stacks" | "does-not-stack" | "unknown";
  /** Optional note shown in UI & PRICING_SOURCES.md */
  pricingNote?: string;
  pricingUrl: string;
  checkedDate: string;
  /** All catalog prices use `currency` and `priceUnit`; an unknown value is null. */
  qualityTiers: Record<TaskType, QualityTierRank>;
  /** Evidence is task-specific. A tier remains a qualitative estimate, not a guarantee. */
  qualityEvidence: Record<TaskType, TaskQualityEvidence>;
  tierRationale: string;
  tierSourceUrl: string;
}

export type InferredFieldName =
  | "name"
  | "provider"
  | "modelId"
  | "requestsPerMonth"
  | "avgInputTokens"
  | "avgOutputTokens"
  | "taskType"
  | "qualityRequirement"
  | "repeatedPrefixShare"
  | "batchEligibleShare";

export interface WorkloadLineInput {
  id: string;
  name: string;
  provider: ProviderId;
  modelId: string;
  requestsPerMonth: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  /** 0 to 0.95 (percentage expressed as 0-95 in UI, stored as 0-1 in engine or 0-100 in schema) */
  repeatedPrefixShare: number;
  /** 0 to 100 percentage of requests that can wait up to 24 hours */
  batchEligibleShare: number;
  inferredFields?: InferredFieldName[];
}

export interface LeverStep {
  key: "downgrade" | "routing" | "caching" | "batch" | "committed";
  label: string;
  description: string;
  monthlySavings: number;
  monthlyCostIncrease?: number;
  costAfterStep: number;
  applied: boolean;
  skippedReason?: string;
  assumptions?: string;
}

export interface ModelComparisonOption {
  model: ModelSpec;
  estimatedMonthlyCost: number;
  savingsVsCurrent: number;
  savingsPercent: number;
  qualityRank: QualityTierRank;
  /** Optional for compatibility with reports saved before quality evidence was added. */
  qualityEvidence?: TaskQualityEvidence;
  qualityLabel: string;
  meetsRequirement: boolean;
  tradeoff: string;
  isCurrent: boolean;
  isRecommended: boolean;
}

export interface LineOptimizationResult {
  lineId: string;
  lineName: string;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  requestsPerMonth: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  repeatedPrefixShare: number;
  batchEligibleShare: number;
  currentModel: ModelSpec;
  recommendedModel: ModelSpec | null;
  currentModelMeetsRequirement: boolean | null;
  qualityStatus:
    | "current-meets-floor"
    | "upgrade-required"
    | "no-qualifying-alternative"
    | "quality-unverified";
  routingSmallModel: ModelSpec | null;
  routingEasyShare: number;
  routingRationale: string;
  currentMonthlyCost: number;
  monthlyCostIncrease: number;
  /** Optimized monthly cost at list price (downgrade + routing + caching + batch) */
  optimizedListMonthlyCost: number;
  /** Additional discount from Meterline 20% committed capacity */
  meterlineDiscountMonthly: number;
  /** Final monthly cost after Meterline 20% committed capacity */
  optimizedWithMeterlineMonthlyCost: number;
  monthlyListSavings: number;
  monthlyTotalSavingsWithMeterline: number;
  savingsPercentList: number;
  savingsPercentWithMeterline: number;
  annualListSavings: number;
  annualTotalSavingsWithMeterline: number;
  leverBreakdown: {
    downgrade: number;
    routing: number;
    caching: number;
    batch: number;
    committed: number;
  };
  waterfall: LeverStep[];
  oneSentenceReason: string;
  topThreeOptions: ModelComparisonOption[];
}

export interface OptimizationReport {
  generatedAt: string;
  totalRequestsPerMonth: number;
  totalMonthlyTokens: number;
  currentMonthlyCost: number;
  monthlyCostIncrease: number;
  optimizedListMonthlyCost: number;
  meterlineDiscountMonthly: number;
  optimizedWithMeterlineMonthlyCost: number;
  monthlyListSavings: number;
  monthlyTotalSavingsWithMeterline: number;
  annualListSavings: number;
  annualTotalSavingsWithMeterline: number;
  savingsPercentList: number;
  savingsPercentWithMeterline: number;
  leverTotals: {
    downgrade: number;
    routing: number;
    caching: number;
    batch: number;
    committed: number;
  };
  /** Waterfall order explanation shown transparently on the results page */
  leverOrderExplanation: string[];
  meterlineDiscountRate: number;
  savingsBand: "high" | "moderate" | "minimal";
  lines: LineOptimizationResult[];
}

export interface PublicReportRecord {
  id: string;
  createdAt: string;
  title: string;
  report: OptimizationReport;
  /** Explicitly stripped from public responses */
  hasLeadEmail?: boolean;
}

export interface LeadSubmissionResponse {
  id: string;
  shareUrl: string;
  savedTo: "supabase" | "local-demo";
  emailStatus: "sent" | "skipped" | "failed";
  emailMessage?: string;
}
