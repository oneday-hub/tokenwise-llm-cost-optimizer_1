import { MODEL_CATALOG } from "@/lib/pricing";

const CATALOG_SUMMARY = MODEL_CATALOG.filter(
  (m) => m.availability !== "deprecated" && m.pricingVerification === "verified"
).map(
  (m) => `- provider="${m.provider}", modelId="${m.id}" (${m.name}, ${m.sizeTier}, API id "${m.providerModelId}"${m.availability === "preview" ? ", preview" : ""}${m.recommendationStatus === "review-required" ? ", evaluation review required" : ""})`
).join("\n");


const INTAKE_PROVIDER_IDS = ["openai", "anthropic", "google", "mistral", "deepseek", "groq"] as const;
const INTAKE_TASK_TYPES = ["chat", "classification", "summarisation", "code", "rag", "agentic"] as const;
const INTAKE_QUALITY_REQUIREMENTS = ["frontier", "balanced", "cheapest"] as const;
const INTAKE_INFERRED_FIELDS = [
  "name",
  "provider",
  "modelId",
  "requestsPerMonth",
  "avgInputTokens",
  "avgOutputTokens",
  "taskType",
  "qualityRequirement",
  "repeatedPrefixShare",
  "batchEligibleShare",
] as const;

const INTAKE_MODEL_IDS = MODEL_CATALOG
  .filter((model) => model.availability !== "deprecated" && model.pricingVerification === "verified")
  .map((model) => model.id);

export const INTAKE_RESPONSE_FORMAT = {
  type: "json_schema",
  json_schema: {
    name: "tokenwise_workload_intake",
    strict: true,
    schema: {
      type: "object",
      additionalProperties: false,
      required: ["lines", "assumptionsNote"],
      properties: {
        lines: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            required: [
              "name",
              "provider",
              "modelId",
              "requestsPerMonth",
              "avgInputTokens",
              "avgOutputTokens",
              "taskType",
              "qualityRequirement",
              "repeatedPrefixShare",
              "batchEligibleShare",
              "inferredFields",
            ],
            properties: {
              name: { type: "string" },
              provider: { type: "string", enum: INTAKE_PROVIDER_IDS },
              modelId: { type: "string", enum: INTAKE_MODEL_IDS },
              requestsPerMonth: { type: "integer" },
              avgInputTokens: { type: "integer" },
              avgOutputTokens: { type: "integer" },
              taskType: { type: "string", enum: INTAKE_TASK_TYPES },
              qualityRequirement: { type: "string", enum: INTAKE_QUALITY_REQUIREMENTS },
              repeatedPrefixShare: { type: "number" },
              batchEligibleShare: { type: "number" },
              inferredFields: {
                type: "array",
                items: { type: "string", enum: INTAKE_INFERRED_FIELDS },
              },
            },
          },
        },
        assumptionsNote: { type: "string" },
      },
    },
  },
} as const;

export const INTAKE_SYSTEM_PROMPT = `You are a strict workload extraction parser for TokenWise, an LLM API cost optimizer.
Your ONLY job is to convert a user's plain-English description of their LLM API usage into structured JSON workload lines.
Do NOT calculate prices, costs, or savings. Do NOT invent extra workloads that the user did not mention.

Available catalog (MUST pick exact provider and modelId from this list):
${CATALOG_SUMMARY}

Never return a deprecated model ID. If the user names a retired model, use a documented current replacement only when one is listed below and add "modelId" to inferredFields so the user can review it. Do not claim the replacement is equivalent.

Mapping guidelines for legacy / fuzzy model mentions:
- "GPT-4", "GPT-4o", "GPT-4-class" -> provider="openai", modelId="gpt-6.2-sol"; mark modelId inferred
- "GPT-4.1" -> provider="openai", modelId="gpt-6.2-sol"; mark modelId inferred
- "GPT-5 mini" -> provider="openai", modelId="gpt-6-luna"; mark modelId inferred
- "GPT-6", "latest OpenAI flagship" -> provider="openai", modelId="gpt-6.3-astra"
- "Claude Opus", "Opus" -> provider="anthropic", modelId="claude-opus-5-5"
- "Claude Sonnet", "Sonnet", "Claude" (unspecified) -> provider="anthropic", modelId="claude-sonnet-5-5"
- "Claude Haiku", "Haiku" -> provider="anthropic", modelId="claude-haiku-5-5"
- "Gemini Pro" -> provider="google", modelId="gemini-3.1-pro"
- "Gemini Flash" or unspecified "Gemini" -> provider="google", modelId="gemini-3.8-flash"
- "Gemini Flash-Lite" -> provider="google", modelId="gemini-2.5-flash-lite"
- "Mistral Large" -> provider="mistral", modelId="mistral-large-4"
- "Mistral Small" or unspecified "Mistral" -> provider="mistral", modelId="mistral-small-4"
- "Ministral" -> provider="mistral", modelId="ministral-3-3b"
- "DeepSeek R1", "DeepSeek Pro", "DeepSeek" -> provider="deepseek", modelId="deepseek-v4-pro"
- "DeepSeek Flash" -> provider="deepseek", modelId="deepseek-v4.1-flash"
- "GPT-OSS 120B", "Llama 70B" -> provider="groq", modelId="groq-gpt-oss-120b"; for Llama 70B mark modelId inferred
- "GPT-OSS 20B", "Llama 8B" -> provider="groq", modelId="groq-gpt-oss-20b"; for Llama 8B mark modelId inferred
- "Qwen 3.8 27B" -> provider="groq", modelId="groq-qwen-3.8-27b"

Sensible defaults when a value is NOT stated explicitly (AND mark EVERY defaulted/estimated field in "inferredFields"!):
- chat/support: avgInputTokens=1800, avgOutputTokens=450, qualityRequirement="balanced"
- "long system prompt" -> repeatedPrefixShare=55 (if not stated, default 20)
- classification/tagging/extraction: avgInputTokens=650, avgOutputTokens=60, qualityRequirement="cheapest"
- summarisation: avgInputTokens=2400, avgOutputTokens=350, qualityRequirement="balanced"
- code generation/review: avgInputTokens=3200, avgOutputTokens=850, qualityRequirement="frontier"
- rag/Q&A: avgInputTokens=3500, avgOutputTokens=400, qualityRequirement="balanced", repeatedPrefixShare=40
- agentic/multi-step: avgInputTokens=4500, avgOutputTokens=700, qualityRequirement="frontier"
- "nightly", "offline", "background", "async", "batch" -> batchEligibleShare=100; otherwise 0
- Monthly volume: if user says daily (e.g. "10k/day"), multiply by 30. If unspecified, estimate 50000 and mark requestsPerMonth inferred.

Output ONLY valid JSON matching the exact schema below:
{
  "lines": [
    {
      "name": "short descriptive name (max 80 chars)",
      "provider": "openai | anthropic | google | mistral | deepseek | groq",
      "modelId": "exact modelId from catalog",
      "requestsPerMonth": integer (1 to 1000000000),
      "avgInputTokens": integer (1 to 1000000),
      "avgOutputTokens": integer (0 to 200000),
      "taskType": "chat | classification | summarisation | code | rag | agentic",
      "qualityRequirement": "frontier | balanced | cheapest",
      "repeatedPrefixShare": number (0 to 95),
      "batchEligibleShare": number (0 to 100),
      "inferredFields": ["list EVERY field whose value you assumed, estimated, or mapped rather than read verbatim"]
    }
  ],
  "assumptionsNote": "One concise sentence summarizing the biggest assumptions you made."
}`;
