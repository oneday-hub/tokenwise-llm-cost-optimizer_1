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

export interface ModelSpec {
  id: string;
  provider: ProviderId;
  providerLabel: string;
  name: string;
  sizeTier: ModelSizeTier;
  contextWindow: number;
  inputPer1M: number;
  outputPer1M: number;
  supportsPromptCaching: boolean;
  /** Cost per 1M tokens for writing to prompt cache (0 if automatic / no surcharge) */
  cacheWritePer1M: number;
  /** Cost per 1M tokens for reading cached prefix tokens */
  cacheReadPer1M: number;
  /** Approximate fraction of repeated prefix hits that require cache write vs read (e.g., 0.05 = 1 write per 20 reads) */
  defaultCacheWriteRatio: number;
  supportsBatch: boolean;
  /** Discount fraction (0..1) on standard input & output for async 24h batch jobs */
  batchDiscount: number;
  /** Whether provider explicitly stacks batch discount on top of cached reads */
  batchStacksWithCache: boolean;
  /** Optional note shown in UI & PRICING_SOURCES.md */
  pricingNote?: string;
  pricingUrl: string;
  checkedDate: string;
  qualityTiers: Record<TaskType, QualityTierRank>;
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
  recommendedModel: ModelSpec;
  routingSmallModel: ModelSpec | null;
  routingEasyShare: number;
  routingRationale: string;
  currentMonthlyCost: number;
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
