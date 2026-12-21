import {
  ModelSpec,
  ProviderId,
  QualityTierRank,
  TaskQualityEvidence,
  TaskType,
} from "@/types/optimizer";

export const PRICING_CHECKED_DATE = "2026-12-20";

export const PROVIDER_META: Record<
  ProviderId,
  { id: ProviderId; label: string; shortLabel: string; pricingUrl: string; badgeColor: string }
> = {
  openai: {
    id: "openai",
    label: "OpenAI",
    shortLabel: "OpenAI",
    pricingUrl: "https://developers.openai.com/api/docs/pricing",
    badgeColor: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  anthropic: {
    id: "anthropic",
    label: "Anthropic",
    shortLabel: "Anthropic",
    pricingUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    badgeColor: "bg-orange-50 text-orange-700 border-orange-200",
  },
  google: {
    id: "google",
    label: "Google (Gemini)",
    shortLabel: "Google",
    pricingUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    badgeColor: "bg-blue-50 text-blue-700 border-blue-200",
  },
  mistral: {
    id: "mistral",
    label: "Mistral",
    shortLabel: "Mistral",
    pricingUrl: "https://docs.mistral.ai/inference/pricing",
    badgeColor: "bg-amber-50 text-amber-800 border-amber-200",
  },
  deepseek: {
    id: "deepseek",
    label: "DeepSeek",
    shortLabel: "DeepSeek",
    pricingUrl: "https://api-docs.deepseek.com/quick_start/pricing",
    badgeColor: "bg-indigo-50 text-indigo-700 border-indigo-200",
  },
  groq: {
    id: "groq",
    label: "Groq (Llama Open-Weight)",
    shortLabel: "Groq / Llama",
    pricingUrl: "https://console.groq.com/docs/models",
    badgeColor: "bg-rose-50 text-rose-700 border-rose-200",
  },
};

export const TASK_TYPE_META: Record<
  TaskType,
  { label: string; shortLabel: string; description: string; defaultRoutingShare: number; routingRationale: string }
> = {
  classification: {
    label: "Classification / Extraction",
    shortLabel: "Classification",
    description: "Tagging, sentiment, JSON entity extraction, routing labels",
    defaultRoutingShare: 0.75,
    routingRationale:
      "The 75% easy-request split is an assumption. A small target is considered only when its task-specific modeled tier clears the selected floor; evaluate on your own examples before production routing.",
  },
  summarisation: {
    label: "Summarisation",
    shortLabel: "Summarisation",
    description: "Condensing tickets, transcripts, articles, or nightly digests",
    defaultRoutingShare: 0.6,
    routingRationale:
      "The 60% easy-request split is an assumption. Any small target must clear the selected summarisation tier; evaluate summary faithfulness on your own documents before production routing.",
  },
  chat: {
    label: "Chat / Support Assistant",
    shortLabel: "Chat",
    description: "Customer support bots, conversational copilots, Q&A flows",
    defaultRoutingShare: 0.55,
    routingRationale:
      "The 55% easy-request split is an assumption. Any routing target must clear the selected chat tier; evaluate policy adherence and escalation behavior before production routing.",
  },
  rag: {
    label: "RAG / Document Q&A",
    shortLabel: "RAG / Q&A",
    description: "Grounded answers over retrieved knowledge base chunks",
    defaultRoutingShare: 0.45,
    routingRationale:
      "The 45% easy-request split is an assumption. Any routing target must clear the selected RAG tier; evaluate groundedness and citation behavior before production routing.",
  },
  code: {
    label: "Code Generation & Review",
    shortLabel: "Code",
    description: "PR reviews, refactoring, unit tests, SQL/script generation",
    defaultRoutingShare: 0.3,
    routingRationale:
      "The 30% easy-request split is an assumption. Any routing target must clear the selected code tier; evaluate patch correctness and regression rates before production routing.",
  },
  agentic: {
    label: "Agentic / Multi-step",
    shortLabel: "Agentic",
    description: "Tool calling loops, planning workflows, autonomous execution",
    defaultRoutingShare: 0.2,
    routingRationale:
      "The 20% easy-request split is an assumption. Any routing target must clear the selected agentic tier; evaluate tool selection and multi-step completion before production routing.",
  },
};

export const QUALITY_REQ_META: Record<
  "frontier" | "balanced" | "cheapest",
  { label: string; shortLabel: string; description: string; minRank: QualityTierRank }
> = {
  frontier: {
    label: "Must stay frontier",
    shortLabel: "Frontier",
    description: "Require a Tier 3 modeled placement; validate it on your workload before rollout.",
    minRank: 3,
  },
  balanced: {
    label: "Good enough is fine",
    shortLabel: "Balanced",
    description: "Require a Tier 2 or higher modeled placement; the rank is not a quality guarantee.",
    minRank: 2,
  },
  cheapest: {
    label: "Cheapest that works",
    shortLabel: "Cheapest",
    description: "Choose the lowest-cost catalog model with a Tier 1 or higher modeled placement.",
    minRank: 1,
  },
};

export const QUALITY_RANK_LABELS: Record<QualityTierRank, string> = {
  3: "Tier 3 · Frontier",
  2: "Tier 2 · Production Mid",
  1: "Tier 1 · Fast Utility",
};

/**
 * Published API pricing catalog across 6 providers (flagship, mid-tier, smallest per provider)
 * plus popular legacy GPT-4/5 baselines so cold visitors recognize existing workloads immediately.
 * All rates are USD per 1,000,000 tokens. Checked 2026-12-20.
 */
type ModelCatalogSeed = Pick<
  ModelSpec,
  | "id"
  | "provider"
  | "providerLabel"
  | "name"
  | "sizeTier"
  | "contextWindow"
  | "inputPer1M"
  | "outputPer1M"
  | "cacheReadPer1M"
  | "pricingNote"
  | "pricingUrl"
  | "checkedDate"
  | "qualityTiers"
  | "tierRationale"
  | "tierSourceUrl"
>;

const MODEL_CATALOG_SEED: ModelCatalogSeed[] = [
  // -------------------- OpenAI --------------------
  {
    id: "gpt-6.3-astra",
    provider: "openai",
    providerLabel: "OpenAI",
    name: "GPT-6.3 Astra",
    sizeTier: "flagship",
    contextWindow: 1_050_000,
    inputPer1M: 8.0,
    outputPer1M: 40.0,
    cacheReadPer1M: 0.4,
    pricingNote: "Long-context rates apply above 272K input tokens; 1.05M context window.",
    pricingUrl: "https://openai.com/api/pricing/",
    checkedDate: PRICING_CHECKED_DATE,
    qualityTiers: {
      chat: 3,
      classification: 3,
      summarisation: 3,
      code: 3,
      rag: 3,
      agentic: 3,
    },
    tierRationale: "OpenAI flagship reasoning model positioned for maximum accuracy across coding and multi-step agentic workflows.",
    tierSourceUrl: "https://openai.com/api/pricing/",
  },
  {
    id: "gpt-6.2-sol",
    provider: "openai",
    providerLabel: "OpenAI",
    name: "GPT-6.2 Sol",
    sizeTier: "mid-tier",
    contextWindow: 1_050_000,
    inputPer1M: 2.0,
    outputPer1M: 10.0,
    cacheReadPer1M: 0.1,
    pricingNote: "Long-context rates apply above 272K input tokens; 1.05M context window.",
    pricingUrl: "https://openai.com/api/pricing/",
    checkedDate: PRICING_CHECKED_DATE,
    qualityTiers: {
      chat: 3,
      classification: 3,
      summarisation: 3,
      code: 2,
      rag: 3,
      agentic: 2,
    },
    tierRationale: "General-purpose GPT-6 production workhorse; reaches Tier 3 on language/RAG tasks and Tier 2 on hardest coding/agentic loops.",
    tierSourceUrl: "https://openai.com/api/pricing/",
  },
  {
    id: "gpt-6-luna",
    provider: "openai",
    providerLabel: "OpenAI",
    name: "GPT-6 Luna",
    sizeTier: "smallest",
    contextWindow: 1_050_000,
    inputPer1M: 0.1,
    outputPer1M: 0.5,
    cacheReadPer1M: 0.01,
    pricingNote: "Long-context rates apply above 272K input tokens; 1.05M context window.",
    pricingUrl: "https://openai.com/api/pricing/",
    checkedDate: PRICING_CHECKED_DATE,
    qualityTiers: {
      chat: 1,
      classification: 2,
      summarisation: 2,
      code: 1,
      rag: 1,
      agentic: 1,
    },
    tierRationale: "Smallest GPT-6 tier designed for high-volume extraction, tagging, and concise summarization.",
    tierSourceUrl: "https://openai.com/api/pricing/",
  },
  {
    id: "gpt-4o",
    provider: "openai",
    providerLabel: "OpenAI",
    name: "GPT-4o (Legacy)",
    sizeTier: "flagship",
    contextWindow: 128_000,
    inputPer1M: 2.5,
    outputPer1M: 10.0,
    cacheReadPer1M: 1.25,
    pricingNote: "Legacy baseline retained because many production teams still run GPT-4-class workloads.",
    pricingUrl: "https://openai.com/api/pricing/",
    checkedDate: PRICING_CHECKED_DATE,
    qualityTiers: {
      chat: 2,
      classification: 3,
      summarisation: 2,
      code: 2,
      rag: 2,
      agentic: 2,
    },
    tierRationale: "Widely deployed legacy GPT-4o model; strong baseline but outperformed by newer mid-tier models at lower price.",
    tierSourceUrl: "https://openai.com/api/pricing/",
  },
  {
    id: "gpt-4.1",
    provider: "openai",
    providerLabel: "OpenAI",
    name: "GPT-4.1 (Legacy)",
    sizeTier: "mid-tier",
    contextWindow: 1_000_000,
    inputPer1M: 2.0,
    outputPer1M: 8.0,
    cacheReadPer1M: 0.5,
    pricingNote: "Popular legacy long-context model; 75% cache read discount.",
    pricingUrl: "https://openai.com/api/pricing/",
    checkedDate: PRICING_CHECKED_DATE,
    qualityTiers: {
      chat: 2,
      classification: 3,
      summarisation: 2,
      code: 2,
      rag: 2,
      agentic: 2,
    },
    tierRationale: "Legacy 1M-context coding/instruction model superseded on cost-performance by current generation mid-tiers.",
    tierSourceUrl: "https://openai.com/api/pricing/",
  },
  {
    id: "gpt-5-mini",
    provider: "openai",
    providerLabel: "OpenAI",
    name: "GPT-5 Mini (Legacy)",
    sizeTier: "smallest",
    contextWindow: 400_000,
    inputPer1M: 0.25,
    outputPer1M: 2.0,
    cacheReadPer1M: 0.025,
    pricingNote: "90% automatic cache read discount.",
    pricingUrl: "https://openai.com/api/pricing/",
    checkedDate: PRICING_CHECKED_DATE,
    qualityTiers: {
      chat: 2,
      classification: 2,
      summarisation: 2,
      code: 2,
      rag: 2,
      agentic: 1,
    },
    tierRationale: "Efficient legacy mini model; handles standard structured output and mid-complexity chat well.",
    tierSourceUrl: "https://openai.com/api/pricing/",
  },

  // -------------------- Anthropic --------------------
  {
    id: "claude-opus-5-5",
    provider: "anthropic",
    providerLabel: "Anthropic",
    name: "Claude Opus 5.5",
    sizeTier: "flagship",
    contextWindow: 1_000_000,
    inputPer1M: 4.0,
    outputPer1M: 20.0,
    cacheReadPer1M: 0.2,
    pricingNote: "5-min cache write is $5.00/1M (1.25x input); cache read is $0.20/1M. Batch stacks 50% off.",
    pricingUrl: "https://www.anthropic.com/pricing",
    checkedDate: PRICING_CHECKED_DATE,
    qualityTiers: {
      chat: 3,
      classification: 3,
      summarisation: 3,
      code: 3,
      rag: 3,
      agentic: 3,
    },
    tierRationale: "Anthropic flagship model for highest-reliability coding, complex reasoning, and long-horizon agentic tasks.",
    tierSourceUrl: "https://www.anthropic.com/pricing",
  },
  {
    id: "claude-sonnet-5-5",
    provider: "anthropic",
    providerLabel: "Anthropic",
    name: "Claude Sonnet 5.5",
    sizeTier: "mid-tier",
    contextWindow: 1_000_000,
    inputPer1M: 2.0,
    outputPer1M: 10.0,
    cacheReadPer1M: 0.1,
    pricingNote: "5-min cache write is $2.50/1M; cache read is $0.10/1M. Batch stacks 50% off.",
    pricingUrl: "https://www.anthropic.com/pricing",
    checkedDate: PRICING_CHECKED_DATE,
    qualityTiers: {
      chat: 3,
      classification: 3,
      summarisation: 3,
      code: 3,
      rag: 3,
      agentic: 3,
    },
    tierRationale: "Balanced frontier-grade workhorse across coding, RAG, and agentic tasks at half the price of Opus.",
    tierSourceUrl: "https://www.anthropic.com/pricing",
  },
  {
    id: "claude-haiku-5-5",
    provider: "anthropic",
    providerLabel: "Anthropic",
    name: "Claude Haiku 5.5",
    sizeTier: "smallest",
    contextWindow: 1_000_000,
    inputPer1M: 0.1,
    outputPer1M: 0.5,
    cacheReadPer1M: 0.01,
    pricingNote: "Prompts ≤100K tokens. Prompts >100K bill at $0.50/$2.50 per 1M.",
    pricingUrl: "https://www.anthropic.com/pricing",
    checkedDate: PRICING_CHECKED_DATE,
    qualityTiers: {
      chat: 2,
      classification: 2,
      summarisation: 2,
      code: 1,
      rag: 2,
      agentic: 1,
    },
    tierRationale: "Ultra-fast Haiku tier ideal for classification, ticket routing, short RAG, and lightweight chat.",
    tierSourceUrl: "https://www.anthropic.com/pricing",
  },

  // -------------------- Google (Gemini) --------------------
  {
    id: "gemini-3.1-pro",
    provider: "google",
    providerLabel: "Google (Gemini)",
    name: "Gemini 3.1 Pro Preview",
    sizeTier: "flagship",
    contextWindow: 1_000_000,
    inputPer1M: 2.0,
    outputPer1M: 12.0,
    cacheReadPer1M: 0.2,
    pricingNote: "Paid context-cache read is $0.20/$0.40 per 1M above 200K; storage is $4.50 per 1M tokens/hour. Cache savings are omitted until a storage duration is supplied.",
    pricingUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    checkedDate: PRICING_CHECKED_DATE,
    qualityTiers: {
      chat: 3,
      classification: 3,
      summarisation: 3,
      code: 3,
      rag: 3,
      agentic: 3,
    },
    tierRationale: "Google flagship multimodal/reasoning tier with 1M context window for complex RAG and synthesis.",
    tierSourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
  },
  {
    id: "gemini-3.8-flash",
    provider: "google",
    providerLabel: "Google (Gemini)",
    name: "Gemini 3.8 Flash",
    sizeTier: "mid-tier",
    contextWindow: 1_000_000,
    inputPer1M: 0.75,
    outputPer1M: 3.75,
    cacheReadPer1M: 0.075,
    pricingNote: "Paid input/output rates are $0.75/$3.75 through Dec 31, 2026 and $1.50/$7.50 from Jan 1, 2027. Cache storage is separately billed by the hour; no caching savings without a retention duration.",
    pricingUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    checkedDate: PRICING_CHECKED_DATE,
    qualityTiers: {
      chat: 2,
      classification: 3,
      summarisation: 3,
      code: 2,
      rag: 3,
      agentic: 2,
    },
    tierRationale: "High-throughput Flash tier; Google's recommended upgrade target from legacy Gemini 2.5 Pro.",
    tierSourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
  },
  {
    id: "gemini-2.5-flash-lite",
    provider: "google",
    providerLabel: "Google (Gemini)",
    name: "Gemini 2.5 Flash-Lite",
    sizeTier: "smallest",
    contextWindow: 1_000_000,
    inputPer1M: 0.1,
    outputPer1M: 0.4,
    cacheReadPer1M: 0.01,
    pricingNote: "Context-cache storage is $1.00 per 1M tokens/hour. Cache savings are omitted until a storage duration is supplied.",
    pricingUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    checkedDate: PRICING_CHECKED_DATE,
    qualityTiers: {
      chat: 1,
      classification: 2,
      summarisation: 2,
      code: 1,
      rag: 1,
      agentic: 1,
    },
    tierRationale: "Ultra-low latency model suited for high-volume tagging, classification, and simple summarization.",
    tierSourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
  },

  // -------------------- Mistral --------------------
  {
    id: "mistral-large-4",
    provider: "mistral",
    providerLabel: "Mistral",
    name: "Mistral Large 4",
    sizeTier: "flagship",
    contextWindow: 1_000_000,
    inputPer1M: 0.7,
    outputPer1M: 2.1,
    cacheReadPer1M: 0.07,
    pricingNote: "Cached input $0.07/1M. Regional EU/US pinned endpoints add +10%.",
    pricingUrl: "https://mistral.ai/pricing",
    checkedDate: PRICING_CHECKED_DATE,
    qualityTiers: {
      chat: 3,
      classification: 3,
      summarisation: 3,
      code: 2,
      rag: 2,
      agentic: 2,
    },
    tierRationale: "Mistral flagship generalist model; competitive for multilingual chat, extraction, and EU-sovereign deployments.",
    tierSourceUrl: "https://mistral.ai/pricing",
  },
  {
    id: "mistral-small-4",
    provider: "mistral",
    providerLabel: "Mistral",
    name: "Mistral Small 4",
    sizeTier: "mid-tier",
    contextWindow: 256_000,
    inputPer1M: 0.15,
    outputPer1M: 0.6,
    cacheReadPer1M: 0.15,
    pricingNote: "Batch API 50% off. Native prompt caching not guaranteed on this endpoint.",
    pricingUrl: "https://mistral.ai/pricing",
    checkedDate: PRICING_CHECKED_DATE,
    qualityTiers: {
      chat: 2,
      classification: 2,
      summarisation: 2,
      code: 1,
      rag: 2,
      agentic: 1,
    },
    tierRationale: "Strong price/performance production model for routine chat, classification, and RAG.",
    tierSourceUrl: "https://mistral.ai/pricing",
  },
  {
    id: "ministral-3-3b",
    provider: "mistral",
    providerLabel: "Mistral",
    name: "Ministral 3 (3B)",
    sizeTier: "smallest",
    contextWindow: 256_000,
    inputPer1M: 0.1,
    outputPer1M: 0.1,
    cacheReadPer1M: 0.1,
    pricingNote: "Compact edge-class model at symmetric $0.10/$0.10 per 1M tokens.",
    pricingUrl: "https://mistral.ai/pricing",
    checkedDate: PRICING_CHECKED_DATE,
    qualityTiers: {
      chat: 1,
      classification: 1,
      summarisation: 1,
      code: 1,
      rag: 1,
      agentic: 1,
    },
    tierRationale: "Lightweight edge model designed strictly for simple classification, routing, and formatting.",
    tierSourceUrl: "https://mistral.ai/pricing",
  },

  // -------------------- DeepSeek --------------------
  {
    id: "deepseek-v4-pro",
    provider: "deepseek",
    providerLabel: "DeepSeek",
    name: "DeepSeek V4 Pro (Peak)",
    sizeTier: "flagship",
    contextWindow: 1_048_576,
    inputPer1M: 1.32,
    outputPer1M: 3.96,
    cacheReadPer1M: 0.044,
    pricingNote: "API model ID deepseek-v4-pro (V4-Pro-0813); peak weekday UTC rates, off-peak windows cost 50% less. Cache hits are best-effort; minimum prefix and write frequency are not modeled.",
    pricingUrl: "https://api-docs.deepseek.com/quick_start/pricing",
    checkedDate: PRICING_CHECKED_DATE,
    qualityTiers: {
      chat: 3,
      classification: 3,
      summarisation: 3,
      code: 3,
      rag: 2,
      agentic: 2,
    },
    tierRationale: "DeepSeek flagship reasoning/coding model; very competitive output cost and ultra-cheap cache hits.",
    tierSourceUrl: "https://api-docs.deepseek.com/quick_start/pricing",
  },
  {
    id: "deepseek-v4.1-flash",
    provider: "deepseek",
    providerLabel: "DeepSeek",
    name: "DeepSeek V4.1 Flash (Peak)",
    sizeTier: "mid-tier",
    contextWindow: 1_048_576,
    inputPer1M: 0.3,
    outputPer1M: 1.2,
    cacheReadPer1M: 0.006,
    pricingNote: "API model ID deepseek-flash (V4.1-Flash-1214); cache hits are best-effort and no separate batch endpoint is listed.",
    pricingUrl: "https://api-docs.deepseek.com/quick_start/pricing",
    checkedDate: PRICING_CHECKED_DATE,
    qualityTiers: {
      chat: 2,
      classification: 2,
      summarisation: 2,
      code: 2,
      rag: 2,
      agentic: 1,
    },
    tierRationale: "Fast DeepSeek Flash tier with aggressive $0.006/1M cache-hit pricing for repeated system prompts.",
    tierSourceUrl: "https://api-docs.deepseek.com/quick_start/pricing",
  },
  {
    id: "deepseek-v4.1-flash-offpeak",
    provider: "deepseek",
    providerLabel: "DeepSeek",
    name: "DeepSeek V4.1 Flash (Off-Peak)",
    sizeTier: "smallest",
    contextWindow: 1_048_576,
    inputPer1M: 0.15,
    outputPer1M: 0.6,
    cacheReadPer1M: 0.003,
    pricingNote: "API model ID deepseek-flash (V4.1-Flash-1214); requires the provider's published off-peak UTC window. Cache hits are best-effort.",
    pricingUrl: "https://api-docs.deepseek.com/quick_start/pricing",
    checkedDate: PRICING_CHECKED_DATE,
    qualityTiers: {
      chat: 1,
      classification: 2,
      summarisation: 2,
      code: 1,
      rag: 1,
      agentic: 1,
    },
    tierRationale: "Same V4.1 Flash weights scheduled during DeepSeek's 50%-off off-peak UTC window; ideal for async batch-like jobs.",
    tierSourceUrl: "https://api-docs.deepseek.com/quick_start/pricing",
  },

  // -------------------- Groq (current models) --------------------
  {
    id: "groq-gpt-oss-120b",
    provider: "groq",
    providerLabel: "Groq",
    name: "GPT-OSS 120B",
    sizeTier: "flagship",
    contextWindow: 131_072,
    inputPer1M: 0.33,
    outputPer1M: 0.71,
    cacheReadPer1M: 0.17,
    pricingNote: "API model ID openai/gpt-oss-120b. Batch is 50% off and does not stack with prompt caching. Cache threshold varies by model and is not verified here.",
    pricingUrl: "https://console.groq.com/docs/model/openai/gpt-oss-120b",
    checkedDate: PRICING_CHECKED_DATE,
    qualityTiers: { chat: 3, classification: 3, summarisation: 3, code: 3, rag: 3, agentic: 3 },
    tierRationale: "Provider model card positions it for high-capability reasoning, coding, and agentic work; verify with workload evaluations.",
    tierSourceUrl: "https://console.groq.com/docs/model/openai/gpt-oss-120b",
  },
  {
    id: "groq-gpt-oss-20b",
    provider: "groq",
    providerLabel: "Groq",
    name: "GPT-OSS 20B",
    sizeTier: "smallest",
    contextWindow: 131_072,
    inputPer1M: 0.17,
    outputPer1M: 0.36,
    cacheReadPer1M: 0.09,
    pricingNote: "API model ID openai/gpt-oss-20b. Batch is 50% off and does not stack with prompt caching. Cache threshold varies by model and is not verified here.",
    pricingUrl: "https://console.groq.com/docs/model/openai/gpt-oss-20b",
    checkedDate: PRICING_CHECKED_DATE,
    qualityTiers: { chat: 2, classification: 2, summarisation: 2, code: 2, rag: 2, agentic: 2 },
    tierRationale: "Provider model card positions it for cost-efficient reasoning and coding; verify with workload evaluations.",
    tierSourceUrl: "https://console.groq.com/docs/model/openai/gpt-oss-20b",
  },
  {
    id: "groq-qwen-3.8-27b",
    provider: "groq",
    providerLabel: "Groq",
    name: "Qwen 3.8 27B (Preview)",
    sizeTier: "mid-tier",
    contextWindow: 131_072,
    inputPer1M: 0.8,
    outputPer1M: 4.0,
    cacheReadPer1M: null,
    pricingNote: "Preview model. Not included in automatic recommendations; preview availability can change.",
    pricingUrl: "https://console.groq.com/docs/model/qwen/qwen3.8-27b",
    checkedDate: PRICING_CHECKED_DATE,
    qualityTiers: { chat: 2, classification: 2, summarisation: 2, code: 2, rag: 2, agentic: 2 },
    tierRationale: "Provisional catalog fit based on the provider model card; preview status excludes it from automatic recommendations.",
    tierSourceUrl: "https://console.groq.com/docs/model/qwen/qwen3.8-27b",
  },

  // Retained as historical identifiers for saved data. These entries are deprecated.
  {
    id: "llama-3.3-70b-versatile",
    provider: "groq",
    providerLabel: "Groq (Llama)",
    name: "Llama 3.3 70B Versatile",
    sizeTier: "flagship",
    contextWindow: 131_072,
    inputPer1M: 0.59,
    outputPer1M: 0.79,
    cacheReadPer1M: 0.59,
    pricingNote: "Deprecated by Groq; retained only to identify older saved workloads.",
    pricingUrl: "https://groq.com/pricing",
    checkedDate: PRICING_CHECKED_DATE,
    qualityTiers: {
      chat: 2,
      classification: 3,
      summarisation: 2,
      code: 2,
      rag: 2,
      agentic: 1,
    },
    tierRationale: "Largest standard open-weight Llama tier on Groq; very strong output price and ultra-fast LPU throughput.",
    tierSourceUrl: "https://groq.com/pricing",
  },
  {
    id: "llama-4-maverick-17b-128e",
    provider: "groq",
    providerLabel: "Groq (Llama)",
    name: "Llama 4 Maverick (17B-128E)",
    sizeTier: "mid-tier",
    contextWindow: 131_072,
    inputPer1M: 0.2,
    outputPer1M: 0.6,
    cacheReadPer1M: 0.2,
    pricingNote: "Deprecated by Groq; retained only to identify older saved workloads.",
    pricingUrl: "https://groq.com/pricing",
    checkedDate: PRICING_CHECKED_DATE,
    qualityTiers: {
      chat: 2,
      classification: 2,
      summarisation: 2,
      code: 2,
      rag: 2,
      agentic: 1,
    },
    tierRationale: "Llama 4 MoE mid-tier offering balanced instruction following at open-weight commodity pricing.",
    tierSourceUrl: "https://groq.com/pricing",
  },
  {
    id: "llama-3.1-8b-instant",
    provider: "groq",
    providerLabel: "Groq (Llama)",
    name: "Llama 3.1 8B Instant",
    sizeTier: "smallest",
    contextWindow: 131_072,
    inputPer1M: 0.05,
    outputPer1M: 0.08,
    cacheReadPer1M: 0.05,
    pricingNote: "Deprecated by Groq; retained only to identify older saved workloads.",
    pricingUrl: "https://groq.com/pricing",
    checkedDate: PRICING_CHECKED_DATE,
    qualityTiers: {
      chat: 1,
      classification: 1,
      summarisation: 1,
      code: 1,
      rag: 1,
      agentic: 1,
    },
    tierRationale: "Sub-10¢/1M utility model optimized for high-volume tagging, sentiment, and ultra-low latency routing.",
    tierSourceUrl: "https://groq.com/pricing",
  },
];

const PROVIDER_PRICING_DEFAULTS: Record<ProviderId, Partial<ModelSpec>> = {
  openai: {
    availability: "active",
    pricingVerification: "verified",
    recommendationStatus: "eligible",
    currency: "USD",
    priceUnit: "per-1m-tokens",
    cacheStatus: "supported",
    cacheMinPrefixTokens: 1_024,
    cacheWritePricing: "standard-input",
    cacheWriteRates: [],
    cacheDefaultRetention: null,
    defaultCacheWriteRatio: 0.05,
    cacheStorageStatus: "none",
    cacheStoragePer1MTokenHour: null,
    cacheStorageHoursPerWrite: null,
    batchStatus: "supported",
    batchDiscount: 0.5,
    batchCachePolicy: "unknown",
    pricingUrl: "https://developers.openai.com/api/docs/pricing",
  },
  anthropic: {
    availability: "active",
    pricingVerification: "verified",
    recommendationStatus: "eligible",
    currency: "USD",
    priceUnit: "per-1m-tokens",
    cacheStatus: "supported",
    cacheMinPrefixTokens: 512,
    cacheWritePricing: "published-rate",
    cacheWriteRates: [],
    cacheDefaultRetention: "5m",
    defaultCacheWriteRatio: 0.05,
    cacheStorageStatus: "none",
    cacheStoragePer1MTokenHour: null,
    cacheStorageHoursPerWrite: null,
    batchStatus: "supported",
    batchDiscount: 0.5,
    batchCachePolicy: "stacks",
    pricingUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
  },
  google: {
    availability: "active",
    pricingVerification: "verified",
    recommendationStatus: "eligible",
    currency: "USD",
    priceUnit: "per-1m-tokens",
    cacheStatus: "supported",
    cacheMinPrefixTokens: 4_096,
    cacheWritePricing: "standard-input",
    cacheWriteRates: [],
    cacheDefaultRetention: null,
    defaultCacheWriteRatio: 0.05,
    cacheStorageStatus: "priced",
    cacheStoragePer1MTokenHour: null,
    cacheStorageHoursPerWrite: null,
    batchStatus: "supported",
    batchDiscount: 0.5,
    batchCachePolicy: "does-not-stack",
    pricingUrl: "https://ai.google.dev/gemini-api/docs/pricing",
  },
  mistral: {
    availability: "active",
    pricingVerification: "verified",
    recommendationStatus: "eligible",
    currency: "USD",
    priceUnit: "per-1m-tokens",
    cacheStatus: "supported",
    cacheMinPrefixTokens: 64,
    cacheWritePricing: "standard-input",
    cacheWriteRates: [],
    cacheDefaultRetention: "automatic",
    defaultCacheWriteRatio: 0.05,
    cacheStorageStatus: "none",
    cacheStoragePer1MTokenHour: null,
    cacheStorageHoursPerWrite: null,
    batchStatus: "supported",
    batchDiscount: 0.5,
    batchCachePolicy: "unknown",
    pricingUrl: "https://docs.mistral.ai/inference/pricing",
  },
  deepseek: {
    availability: "active",
    pricingVerification: "verified",
    recommendationStatus: "eligible",
    currency: "USD",
    priceUnit: "per-1m-tokens",
    cacheStatus: "supported",
    cacheMinPrefixTokens: null,
    cacheWritePricing: "standard-input",
    cacheWriteRates: [],
    cacheDefaultRetention: "automatic",
    defaultCacheWriteRatio: null,
    cacheStorageStatus: "none",
    cacheStoragePer1MTokenHour: null,
    cacheStorageHoursPerWrite: null,
    batchStatus: "unsupported",
    batchDiscount: null,
    batchCachePolicy: "does-not-stack",
    pricingUrl: "https://api-docs.deepseek.com/quick_start/pricing",
  },
  groq: {
    availability: "active",
    pricingVerification: "verified",
    recommendationStatus: "eligible",
    currency: "USD",
    priceUnit: "per-1m-tokens",
    cacheStatus: "unknown",
    cacheMinPrefixTokens: null,
    cacheWritePricing: "unknown",
    cacheWriteRates: [],
    cacheDefaultRetention: "automatic",
    defaultCacheWriteRatio: null,
    cacheStorageStatus: "unknown",
    cacheStoragePer1MTokenHour: null,
    cacheStorageHoursPerWrite: null,
    batchStatus: "unknown",
    batchDiscount: null,
    batchCachePolicy: "unknown",
    pricingUrl: "https://console.groq.com/docs/models",
  },
};

const MODEL_PRICING_OVERRIDES: Record<string, Partial<ModelSpec>> = {
  "gpt-6.3-astra": {
    cacheWritePricing: "published-rate",
    cacheWriteRates: [
      { retention: "30m", pricePer1M: 10 },
      { retention: "12h", pricePer1M: 20 },
    ],
    cacheDefaultRetention: "30m",
    batchCachePolicy: "unknown",
    longContextPricing: {
      thresholdInputTokens: 272_000,
      inputPer1M: 16,
      outputPer1M: 60,
      cacheReadPer1M: 0.8,
      cacheWriteRates: [
        { retention: "30m", pricePer1M: 20 },
        { retention: "12h", pricePer1M: 40 },
      ],
    },
  },
  "gpt-6.2-sol": {
    cacheWritePricing: "published-rate",
    cacheWriteRates: [
      { retention: "30m", pricePer1M: 2.5 },
      { retention: "12h", pricePer1M: 5 },
    ],
    cacheDefaultRetention: "30m",
    batchCachePolicy: "unknown",
    longContextPricing: {
      thresholdInputTokens: 272_000,
      inputPer1M: 4,
      outputPer1M: 15,
      cacheReadPer1M: 0.2,
      cacheWriteRates: [
        { retention: "30m", pricePer1M: 5 },
        { retention: "12h", pricePer1M: 10 },
      ],
    },
  },
  "gpt-6-luna": {
    cacheWritePricing: "published-rate",
    cacheWriteRates: [
      { retention: "30m", pricePer1M: 0.125 },
      { retention: "12h", pricePer1M: 0.25 },
    ],
    cacheDefaultRetention: "30m",
    batchCachePolicy: "unknown",
    longContextPricing: {
      thresholdInputTokens: 272_000,
      inputPer1M: 0.2,
      outputPer1M: 0.75,
      cacheReadPer1M: 0.02,
      cacheWriteRates: [
        { retention: "30m", pricePer1M: 0.25 },
        { retention: "12h", pricePer1M: 0.5 },
      ],
    },
  },
  "gpt-4o": {
    availability: "deprecated",
    pricingVerification: "verified",
    providerModelId: "gpt-4o",
    cacheMinPrefixTokens: null,
    defaultCacheWriteRatio: null,
    batchCachePolicy: "unknown",
    pricingUrl: "https://developers.openai.com/api/docs/models/gpt-4o",
    pricingNote: "Deprecated. $2.50 input / $10 output and $1.25 cached input per 1M tokens; avoid for new workloads.",
  },
  "gpt-4.1": {
    availability: "deprecated",
    pricingVerification: "verified",
    providerModelId: "gpt-4.1",
    contextWindow: 1_047_576,
    cacheMinPrefixTokens: null,
    defaultCacheWriteRatio: null,
    batchCachePolicy: "unknown",
    pricingUrl: "https://developers.openai.com/api/docs/models/gpt-4.1",
    pricingNote: "Deprecated; scheduled to shut down January 14, 2027. Official rates remain $2/$8 with $0.50 cached input per 1M tokens.",
  },
  "gpt-5-mini": {
    availability: "deprecated",
    pricingVerification: "unverified",
    providerModelId: "gpt-5-mini",
    inputPer1M: null,
    outputPer1M: null,
    cacheMinPrefixTokens: null,
    cacheStatus: "unsupported",
    cacheReadPer1M: null,
    cacheWritePricing: "unknown",
    defaultCacheWriteRatio: null,
    batchStatus: "unsupported",
    batchDiscount: null,
    batchCachePolicy: "unknown",
    pricingUrl: "https://developers.openai.com/api/docs/models/gpt-5-mini",
    pricingNote: "Shut down December 11, 2026. Historical rates were $0.25/$2 with $0.025 cached input per 1M tokens; current pricing is unavailable.",
  },
  "claude-opus-5-5": {
    cacheWriteRates: [
      { retention: "5m", pricePer1M: 5 },
      { retention: "1h", pricePer1M: 8 },
    ],
  },
  "claude-sonnet-5-5": {
    cacheWriteRates: [
      { retention: "5m", pricePer1M: 2.5 },
      { retention: "1h", pricePer1M: 4 },
    ],
  },
  "claude-haiku-5-5": {
    cacheWriteRates: [
      { retention: "5m", pricePer1M: 0.125 },
      { retention: "1h", pricePer1M: 0.2 },
    ],
    longContextPricing: {
      thresholdInputTokens: 100_000,
      inputPer1M: 0.5,
      outputPer1M: 2.5,
      cacheReadPer1M: 0.05,
      cacheWriteRates: [
        { retention: "5m", pricePer1M: 0.625 },
        { retention: "1h", pricePer1M: 1 },
      ],
    },
  },
  "gemini-3.1-pro": {
    providerModelId: "gemini-3.1-pro-preview",
    availability: "preview",
    longContextPricing: {
      thresholdInputTokens: 200_000,
      inputPer1M: 4,
      outputPer1M: 18,
      cacheReadPer1M: 0.4,
    },
    cacheStoragePer1MTokenHour: 4.5,
    cacheStorageHoursPerWrite: null,
    pricingUrl: "https://ai.google.dev/gemini-api/docs/pricing#gemini-3.1-pro-preview",
    pricingNote: "Preview model. Input/output: $2/$12 through 200K tokens and $4/$18 above; cached reads are $0.20/$0.40, plus $4.50 per 1M tokens/hour storage. No cache savings are estimated until a TTL is supplied.",
  },
  "gemini-3.8-flash": {
    pricingUrl: "https://ai.google.dev/gemini-api/docs/pricing#gemini-3.8-flash",
    pricingNote: "Introductory $0.75/$3.75 rates through Dec 31, 2026; $1.50/$7.50 and $1 storage per 1M tokens/hour starting Jan 1, 2027. No cache savings without a TTL.",
    cacheStoragePer1MTokenHour: 0.5,
    cacheStorageHoursPerWrite: null,
  },
  "gemini-2.5-flash-lite": {
    cacheMinPrefixTokens: 2_048,
    cacheStoragePer1MTokenHour: 1,
    cacheStorageHoursPerWrite: null,
    pricingUrl: "https://ai.google.dev/gemini-api/docs/pricing#gemini-2.5-flash-lite",
  },
  "mistral-large-4": {
    providerModelId: "mistral-large",
    cacheReadPer1M: 0.07,
    pricingUrl: "https://docs.mistral.ai/models/mistral-large-4-0",
  },
  "mistral-small-4": {
    providerModelId: "mistral-small-2603",
    cacheStatus: "unknown",
    cacheMinPrefixTokens: null,
    cacheReadPer1M: null,
    cacheWritePricing: "unknown",
    defaultCacheWriteRatio: null,
    pricingUrl: "https://docs.mistral.ai/models/mistral-small-4-0-26-03",
  },
  "ministral-3-3b": {
    providerModelId: "ministral-3b-2512",
    cacheStatus: "unknown",
    cacheMinPrefixTokens: null,
    cacheReadPer1M: null,
    cacheWritePricing: "unknown",
    defaultCacheWriteRatio: null,
    pricingUrl: "https://docs.mistral.ai/models/ministral-3-3b-25-12",
  },
  "deepseek-v4-pro": {
    providerModelId: "deepseek-v4-pro",
  },
  "deepseek-v4.1-flash": {
    providerModelId: "deepseek-flash",
    name: "DeepSeek V4.1 Flash (Peak)",
  },
  "deepseek-v4.1-flash-offpeak": {
    providerModelId: "deepseek-flash",
    name: "DeepSeek V4.1 Flash (Off-Peak)",
  },
  "groq-gpt-oss-120b": {
    providerModelId: "openai/gpt-oss-120b",
    recommendationStatus: "review-required",
    cacheStatus: "supported",
    cacheMinPrefixTokens: null,
    cacheWritePricing: "standard-input",
    cacheReadPer1M: 0.17,
    defaultCacheWriteRatio: null,
    batchStatus: "supported",
    batchDiscount: 0.5,
    batchCachePolicy: "does-not-stack",
    pricingUrl: "https://console.groq.com/docs/model/openai/gpt-oss-120b",
  },
  "groq-gpt-oss-20b": {
    providerModelId: "openai/gpt-oss-20b",
    recommendationStatus: "review-required",
    cacheStatus: "supported",
    cacheMinPrefixTokens: null,
    cacheWritePricing: "standard-input",
    cacheReadPer1M: 0.09,
    defaultCacheWriteRatio: null,
    batchStatus: "supported",
    batchDiscount: 0.5,
    batchCachePolicy: "does-not-stack",
    pricingUrl: "https://console.groq.com/docs/model/openai/gpt-oss-20b",
  },
  "groq-qwen-3.8-27b": {
    providerModelId: "qwen/qwen3.8-27b",
    availability: "preview",
    recommendationStatus: "review-required",
    cacheStatus: "unknown",
    cacheMinPrefixTokens: null,
    cacheReadPer1M: null,
    cacheWritePricing: "unknown",
    defaultCacheWriteRatio: null,
    batchStatus: "unknown",
    batchDiscount: null,
    pricingUrl: "https://console.groq.com/docs/model/qwen/qwen3.8-27b",
  },
  "llama-3.3-70b-versatile": {
    providerModelId: "llama-3.3-70b-versatile",
    availability: "deprecated",
    pricingVerification: "unverified",
    inputPer1M: null,
    outputPer1M: null,
    cacheStatus: "unsupported",
    cacheMinPrefixTokens: null,
    cacheReadPer1M: null,
    cacheWritePricing: "unsupported",
    defaultCacheWriteRatio: null,
    batchStatus: "unsupported",
    batchDiscount: null,
    batchCachePolicy: "unknown",
    pricingUrl: "https://console.groq.com/docs/deprecations",
  },
  "llama-4-maverick-17b-128e": {
    providerModelId: "meta-llama/llama-4-maverick-17b-128e-instruct",
    availability: "deprecated",
    pricingVerification: "unverified",
    inputPer1M: null,
    outputPer1M: null,
    cacheStatus: "unsupported",
    cacheMinPrefixTokens: null,
    cacheReadPer1M: null,
    cacheWritePricing: "unsupported",
    defaultCacheWriteRatio: null,
    batchStatus: "unsupported",
    batchDiscount: null,
    batchCachePolicy: "unknown",
    pricingUrl: "https://console.groq.com/docs/deprecations",
  },
  "llama-3.1-8b-instant": {
    providerModelId: "llama-3.1-8b-instant",
    availability: "deprecated",
    pricingVerification: "unverified",
    inputPer1M: null,
    outputPer1M: null,
    cacheStatus: "unsupported",
    cacheMinPrefixTokens: null,
    cacheReadPer1M: null,
    cacheWritePricing: "unsupported",
    defaultCacheWriteRatio: null,
    batchStatus: "unsupported",
    batchDiscount: null,
    batchCachePolicy: "unknown",
    pricingUrl: "https://console.groq.com/docs/deprecations",
  },
};

function isModelSpec(value: Partial<ModelSpec>): value is ModelSpec {
  const validPrice = (price: number | null | undefined) =>
    price === null || (typeof price === "number" && Number.isFinite(price) && price >= 0);
  const validRetention = (retention: unknown): retention is ModelSpec["cacheDefaultRetention"] =>
    retention === null ||
    retention === "5m" ||
    retention === "30m" ||
    retention === "1h" ||
    retention === "12h" ||
    retention === "automatic";

  return (
    typeof value.id === "string" &&
    typeof value.providerModelId === "string" &&
    typeof value.provider === "string" &&
    typeof value.providerLabel === "string" &&
    typeof value.name === "string" &&
    (value.availability === "active" || value.availability === "preview" || value.availability === "deprecated") &&
    (value.pricingVerification === "verified" || value.pricingVerification === "unverified") &&
    (value.recommendationStatus === "eligible" || value.recommendationStatus === "review-required") &&
    value.currency === "USD" &&
    value.priceUnit === "per-1m-tokens" &&
    (value.contextWindow === null || (typeof value.contextWindow === "number" && value.contextWindow > 0)) &&
    validPrice(value.inputPer1M) &&
    validPrice(value.outputPer1M) &&
    (value.pricingVerification !== "verified" || (value.inputPer1M !== null && value.outputPer1M !== null)) &&
    (value.pricingVerification !== "unverified" || (value.inputPer1M === null && value.outputPer1M === null)) &&
    (value.cacheStatus === "supported" || value.cacheStatus === "unsupported" || value.cacheStatus === "unknown") &&
    (value.cacheMinPrefixTokens === null || (typeof value.cacheMinPrefixTokens === "number" && value.cacheMinPrefixTokens > 0)) &&
    validPrice(value.cacheReadPer1M) &&
    (value.cacheWritePricing === "published-rate" || value.cacheWritePricing === "standard-input" || value.cacheWritePricing === "unknown" || value.cacheWritePricing === "unsupported") &&
    Array.isArray(value.cacheWriteRates) &&
    value.cacheWriteRates.every((rate) => validRetention(rate.retention) && validPrice(rate.pricePer1M) && rate.pricePer1M !== null) &&
    validRetention(value.cacheDefaultRetention) &&
    (value.defaultCacheWriteRatio === null || (typeof value.defaultCacheWriteRatio === "number" && value.defaultCacheWriteRatio >= 0 && value.defaultCacheWriteRatio <= 1)) &&
    (value.cacheStorageStatus === "none" || value.cacheStorageStatus === "priced" || value.cacheStorageStatus === "unknown") &&
    validPrice(value.cacheStoragePer1MTokenHour) &&
    (value.cacheStorageStatus !== "priced" || value.cacheStoragePer1MTokenHour !== null) &&
    (value.cacheStorageHoursPerWrite === null || (typeof value.cacheStorageHoursPerWrite === "number" && value.cacheStorageHoursPerWrite >= 0)) &&
    (value.batchStatus === "supported" || value.batchStatus === "unsupported" || value.batchStatus === "unknown") &&
    (value.batchDiscount === null || (typeof value.batchDiscount === "number" && value.batchDiscount >= 0 && value.batchDiscount <= 1)) &&
    (value.batchCachePolicy === "stacks" || value.batchCachePolicy === "does-not-stack" || value.batchCachePolicy === "unknown") &&
    typeof value.pricingUrl === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(value.checkedDate ?? "") &&
    Boolean(value.qualityTiers) &&
    isTaskQualityEvidenceMap(value.qualityEvidence) &&
    typeof value.tierRationale === "string" &&
    typeof value.tierSourceUrl === "string"
  );
}

function isTaskQualityEvidenceMap(value: unknown): value is Record<TaskType, TaskQualityEvidence> {
  if (typeof value !== "object" || value === null) return false;
  const evidence = value as Partial<Record<TaskType, unknown>>;
  return (Object.keys(TASK_TYPE_META) as TaskType[]).every((taskType) => {
    const item = evidence[taskType];
    if (typeof item !== "object" || item === null) return false;
    const record = item as Partial<TaskQualityEvidence>;
    return (
      (record.status === "benchmark-informed" || record.status === "heuristic" || record.status === "unverified") &&
      Array.isArray(record.sourceUrls) &&
      record.sourceUrls.every((url) => typeof url === "string") &&
      typeof record.note === "string"
    );
  });
}

const QUALITY_EVIDENCE_SOURCES: Partial<Record<string, string>> = {
  "gpt-6.3-astra": "https://artificialanalysis.ai/articles/artificial-analysis-intelligence-index-v5-1",
  "gpt-6.2-sol": "https://artificialanalysis.ai/articles/artificial-analysis-intelligence-index-v5-1",
  "claude-opus-5-5": "https://artificialanalysis.ai/articles/artificial-analysis-intelligence-index-v5-1",
  "claude-sonnet-5-5": "https://labs.scale.com/leaderboard/swe_bench_pro_public_v2?tab=full",
  "claude-haiku-5-5": "https://labs.scale.com/leaderboard/swe_bench_pro_public_v2?tab=full",
  "gemini-3.8-flash": "https://labs.scale.com/leaderboard/swe_bench_pro_public_v2?tab=full",
};

function buildQualityEvidence(modelId: string, unverified: boolean): Record<TaskType, TaskQualityEvidence> {
  const defaultEvidence: TaskQualityEvidence = unverified
    ? {
        status: "unverified",
        sourceUrls: [],
        note: "This model's task quality placement is unverified; it cannot satisfy an automatic quality recommendation.",
      }
    : {
        status: "heuristic",
        sourceUrls: [],
        note: "Heuristic task placement; no directly comparable public benchmark result is recorded for this model and task.",
      };
  const codeSource = QUALITY_EVIDENCE_SOURCES[modelId];
  const codeEvidence: TaskQualityEvidence = codeSource
    ? {
        status: "benchmark-informed",
        sourceUrls: [codeSource],
        note: "Public software-engineering benchmark coverage exists. The ordinal tier is still a qualitative mapping, not a score or an equivalence claim.",
      }
    : defaultEvidence;

  return {
    chat: defaultEvidence,
    classification: defaultEvidence,
    summarisation: defaultEvidence,
    code: codeEvidence,
    rag: defaultEvidence,
    agentic: defaultEvidence,
  };
}

export const MODEL_CATALOG: ModelSpec[] = MODEL_CATALOG_SEED.map((model) => {
  const providerDefaults = PROVIDER_PRICING_DEFAULTS[model.provider];
  const modelOverrides = MODEL_PRICING_OVERRIDES[model.id] ?? {};
  // Deprecation controls availability, not historical task-quality evidence.
  // Only an explicit review-required status means the catalogue has not assessed quality.
  const qualityPlacementUnverified =
    modelOverrides.recommendationStatus === "review-required";
  const candidate = {
    ...model,
    ...providerDefaults,
    ...modelOverrides,
    providerModelId: modelOverrides.providerModelId ?? model.id,
    qualityEvidence: buildQualityEvidence(model.id, qualityPlacementUnverified),
    tierRationale: qualityPlacementUnverified
      ? "Unverified task-quality placement; excluded from automatic quality recommendations."
      : "Ordinal task-quality placement is a heuristic unless its task-specific evidence is marked benchmark-informed.",
    tierSourceUrl: QUALITY_EVIDENCE_SOURCES[model.id] ?? "",
    checkedDate: PRICING_CHECKED_DATE,
  };
  if (!isModelSpec(candidate)) {
    throw new Error(`Invalid pricing catalog record: ${model.id}`);
  }
  return candidate;
});

export function getModelById(modelId: string): ModelSpec | undefined {
  return MODEL_CATALOG.find((m) => m.id === modelId);
}

export function formatPricePerMillion(price: number | null): string {
  return price === null ? "Unverified" : `$${price.toFixed(2)}`;
}

export function getModelsByProvider(provider: ProviderId): ModelSpec[] {
  return MODEL_CATALOG.filter(
    (m) => m.provider === provider && m.availability !== "deprecated" && m.pricingVerification === "verified"
  );
}

export function getDefaultModelForProvider(provider: ProviderId): ModelSpec | null {
  const models = getModelsByProvider(provider);
  return models[0] ?? null;
}

export const ALL_PROVIDER_IDS: ProviderId[] = [
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "groq",
];
