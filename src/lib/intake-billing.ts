export const DEFAULT_OPENAI_INTAKE_MODEL = "gpt-6-luna";
export const INTAKE_MAX_COMPLETION_TOKENS = 900;
const INPUT_TOKEN_FRAMING_ALLOWANCE = 512;
const RESERVATION_MARGIN_BPS = 11_500;

export interface IntakeModelPricing {
  modelId: string;
  inputPer1M: number;
  cachedInputPer1M: number;
  outputPer1M: number;
  pricingUrl: string;
  checkedDate: string;
  reasoningEffort: "none" | "low";
}

/**
 * Standard text-token rates in USD per 1M tokens.
 * Unknown model IDs are rejected before an OpenAI request is sent.
 */
export const INTAKE_MODEL_PRICING: Readonly<Record<string, IntakeModelPricing>> = {
  "gpt-6-luna": {
    modelId: "gpt-6-luna",
    reasoningEffort: "none",
    inputPer1M: 0.10,
    cachedInputPer1M: 0.01,
    outputPer1M: 0.50,
    pricingUrl: "https://developers.openai.com/api/docs/models/gpt-6-luna",
    checkedDate: "2026-12-21",
  },
  "gpt-6.1-terra": {
    modelId: "gpt-6.1-terra",
    reasoningEffort: "none",
    inputPer1M: 1.00,
    cachedInputPer1M: 0.05,
    outputPer1M: 5.00,
    pricingUrl: "https://developers.openai.com/api/docs/pricing",
    checkedDate: "2026-12-21",
  },
  "gpt-6.2-sol": {
    modelId: "gpt-6.2-sol",
    reasoningEffort: "low",
    inputPer1M: 2.00,
    cachedInputPer1M: 0.10,
    outputPer1M: 10.00,
    pricingUrl: "https://developers.openai.com/api/docs/pricing",
    checkedDate: "2026-12-21",
  },
  "gpt-6.3-astra": {
    modelId: "gpt-6.3-astra",
    reasoningEffort: "low",
    inputPer1M: 8.00,
    cachedInputPer1M: 0.40,
    outputPer1M: 40.00,
    pricingUrl: "https://developers.openai.com/api/docs/pricing",
    checkedDate: "2026-12-21",
  },
  "gpt-5.4-mini-2026-03-17": {
    modelId: "gpt-5.4-mini-2026-03-17",
    reasoningEffort: "none",
    inputPer1M: 0.75,
    cachedInputPer1M: 0.075,
    outputPer1M: 4.50,
    pricingUrl: "https://developers.openai.com/api/docs/models/gpt-5.4-mini",
    checkedDate: "2026-12-21",
  },
};

export function resolveIntakeModelPricing(
  configuredModel: string | undefined = process.env.OPENAI_INTAKE_MODEL
): IntakeModelPricing | null {
  const modelId = configuredModel?.trim() || DEFAULT_OPENAI_INTAKE_MODEL;
  return INTAKE_MODEL_PRICING[modelId] ?? null;
}

/**
 * Reserve against a conservative input-token upper bound: one token per UTF-8
 * byte, plus message framing, schema overhead, and the full completion limit.
 * The extra 15% margin covers small provider-side tokenization/accounting variation.
 *
 * Result is integer micro-USD (1 USD = 1,000,000 micro-USD).
 */
export function estimateMaximumIntakeCostMicroUsd(params: {
  model: IntakeModelPricing;
  systemPrompt: string;
  userDescription: string;
  responseFormat: unknown;
  maxCompletionTokens?: number;
}): number {
  const inputBytes =
    Buffer.byteLength(params.systemPrompt, "utf8") +
    Buffer.byteLength(params.userDescription, "utf8") +
    Buffer.byteLength(JSON.stringify(params.responseFormat), "utf8");
  const maxInputTokens = inputBytes + INPUT_TOKEN_FRAMING_ALLOWANCE;
  const maxCompletionTokens =
    params.maxCompletionTokens ?? INTAKE_MAX_COMPLETION_TOKENS;

  const baseMicroUsd =
    maxInputTokens * params.model.inputPer1M +
    maxCompletionTokens * params.model.outputPer1M;

  return Math.ceil((baseMicroUsd * RESERVATION_MARGIN_BPS) / 10_000);
}

export interface OpenAIChatUsage {
  prompt_tokens: number;
  completion_tokens: number;
  prompt_tokens_details?: {
    cached_tokens?: number | null;
  } | null;
}

/** Returns null when token usage is unavailable; callers must retain the reservation. */
export function calculateActualIntakeCostMicroUsd(
  model: IntakeModelPricing,
  usage: OpenAIChatUsage | null | undefined
): number | null {
  if (
    !usage ||
    !Number.isFinite(usage.prompt_tokens) ||
    !Number.isFinite(usage.completion_tokens) ||
    usage.prompt_tokens < 0 ||
    usage.completion_tokens < 0
  ) {
    return null;
  }

  const promptTokens = Math.floor(usage.prompt_tokens);
  const completionTokens = Math.floor(usage.completion_tokens);
  const cachedTokens = Math.min(
    promptTokens,
    Math.max(0, Math.floor(usage.prompt_tokens_details?.cached_tokens ?? 0))
  );
  const uncachedTokens = promptTokens - cachedTokens;

  return Math.ceil(
    uncachedTokens * model.inputPer1M +
    cachedTokens * model.cachedInputPer1M +
    completionTokens * model.outputPer1M
  );
}
