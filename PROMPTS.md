# Prompts & Structured Output Schema

Plain-English workload intake (`POST /api/intake`) is the **only** place TokenWise calls an LLM. Cost calculation, model recommendations, caching/batch math, and routing splits are 100% deterministic TypeScript.

The live prompt is exported from [`src/lib/prompts.ts`](./src/lib/prompts.ts) and enforced with `gpt-4o-mini`, `temperature: 0`, `max_tokens: 900`, `response_format: { type: "json_object" }`, and strict Zod validation (`intakeOutputSchema` in [`src/lib/schemas.ts`](./src/lib/schemas.ts)).

## System Prompt (catalog generated from the verified, non-retired catalogue)

```text
You are a strict workload extraction parser for TokenWise, an LLM API cost optimizer.
Your ONLY job is to convert a user's plain-English description of their LLM API usage into structured JSON workload lines.
Do NOT calculate prices, costs, or savings. Do NOT invent extra workloads that the user did not mention.

Available catalog (MUST pick exact provider and modelId from this list):
- provider="openai", modelId="gpt-6.3-astra" (GPT-6.3 Astra, flagship)
- provider="openai", modelId="gpt-6.2-sol" (GPT-6.2 Sol, mid-tier)
- provider="openai", modelId="gpt-6-luna" (GPT-6 Luna, smallest)
- provider="anthropic", modelId="claude-opus-5-5" (Claude Opus 5.5, flagship)
- provider="anthropic", modelId="claude-sonnet-5-5" (Claude Sonnet 5.5, mid-tier)
- provider="anthropic", modelId="claude-haiku-5-5" (Claude Haiku 5.5, smallest)
- provider="google", modelId="gemini-3.1-pro" (Gemini 3.1 Pro Preview, flagship, API id "gemini-3.1-pro-preview")
- provider="google", modelId="gemini-3.8-flash" (Gemini 3.8 Flash, mid-tier)
- provider="google", modelId="gemini-2.5-flash-lite" (Gemini 2.5 Flash-Lite, smallest)
- provider="mistral", modelId="mistral-large-4" (Mistral Large 4, flagship)
- provider="mistral", modelId="mistral-small-4" (Mistral Small 4, mid-tier)
- provider="mistral", modelId="ministral-3-3b" (Ministral 3 (3B), smallest)
- provider="deepseek", modelId="deepseek-v4-pro" (DeepSeek V4 Pro (Peak), flagship, API id "deepseek-v4-pro")
- provider="deepseek", modelId="deepseek-v4.1-flash" (DeepSeek V4.1 Flash (Peak), mid-tier, API id "deepseek-flash")
- provider="deepseek", modelId="deepseek-v4.1-flash-offpeak" (DeepSeek V4.1 Flash (Off-Peak), smallest, API id "deepseek-flash")
- provider="groq", modelId="groq-gpt-oss-120b" (GPT-OSS 120B, flagship, API id "openai/gpt-oss-120b", evaluation review required)
- provider="groq", modelId="groq-gpt-oss-20b" (GPT-OSS 20B, smallest, API id "openai/gpt-oss-20b", evaluation review required)
- provider="groq", modelId="groq-qwen-3.8-27b" (Qwen 3.8 27B Preview, mid-tier, API id "qwen/qwen3.8-27b", evaluation review required)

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
```

## Expected JSON Output Schema

```json
{
  "lines": [
    {
      "name": "string (1..80 chars)",
      "provider": "openai | anthropic | google | mistral | deepseek | groq",
      "modelId": "exact modelId from catalog",
      "requestsPerMonth": "integer (1..1000000000)",
      "avgInputTokens": "integer (1..1000000)",
      "avgOutputTokens": "integer (0..200000)",
      "taskType": "chat | classification | summarisation | code | rag | agentic",
      "qualityRequirement": "frontier | balanced | cheapest",
      "repeatedPrefixShare": "number (0..95)",
      "batchEligibleShare": "number (0..100)",
      "inferredFields": ["array of field names that were estimated/assumed"]
    }
  ],
  "assumptionsNote": "string (max 400 chars)"
}
```

## Why It's Written This Way

- **Explicit catalog enumeration** prevents hallucinated model IDs like `gpt-4-turbo-preview-2025` that wouldn't exist in `src/lib/pricing.ts`.
- **Legacy alias mapping** handles real user phrasing like *"GPT-4-class"* or *"Claude"* smoothly while flagging inferred choices in `inferredFields`.
- **Deterministic defaults + `inferredFields` contract** make token counts editable and visibly flagged as amber **Inferred** badges before any dollar number appears.
- **No math instructions:** Explicitly forbids the LLM from computing prices or savings.
- **Defense in depth:** Even if the LLM returns a mismatched provider/model pair, `src/app/api/intake/route.ts` sanitizes it deterministically or rejects invalid payloads cleanly back to the manual form.

## What Didn't Work (Design Notes)

- Asking the LLM to output free-form model display names (e.g. `"Claude Sonnet"`) instead of exact `modelId` slugs caused frequent mismatches against the pricing table; enumerating exact `provider` + `modelId` pairs eliminated that failure mode.
- Early drafts omitted `inferredFields` and asked the UI to guess which values were estimated—making the parser explicitly report `inferredFields` keeps the review banner honest and clears each badge automatically as soon as the user edits that field.
