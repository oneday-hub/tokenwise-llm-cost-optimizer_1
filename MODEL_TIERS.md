# Model Quality Tiers

TokenWise maps every model in `src/lib/pricing.ts` to an integer quality rank per task type:

- **Tier 3 — Frontier:** Highest reliability for nuanced reasoning, brand-critical tone, complex code, or multi-step tool use. Eligible when user picks *"Must stay frontier"*.
- **Tier 2 — Production Mid:** Strong enough for most production SaaS workflows after running a quick eval set. Eligible for *"Good enough is fine"* and *"Cheapest that works"*.
- **Tier 1 — Fast Utility:** Best reserved for short classifications, extraction, simple summaries, or high-volume routed easy requests. Eligible for *"Cheapest that works"* and smart-routing easy splits.

## Tier Matrix by Task Type

| Model | Provider | Chat | Classif. | Summar. | Code | RAG/Q&A | Agentic | Primary Source |
| --- | --- | :---: | :---: | :---: | :---: | :---: | :---: | --- |
| GPT-6.3 Astra | OpenAI | 3 | 3 | 3 | 3 | 3 | 3 | https://openai.com/api/pricing/ |
| GPT-6.2 Sol | OpenAI | 3 | 3 | 3 | 2 | 3 | 2 | https://openai.com/api/pricing/ |
| GPT-6 Luna | OpenAI | 1 | 2 | 2 | 1 | 1 | 1 | https://openai.com/api/pricing/ |
| GPT-4o (Legacy) | OpenAI | 2 | 3 | 2 | 2 | 2 | 2 | https://openai.com/api/pricing/ |
| GPT-4.1 (Legacy) | OpenAI | 2 | 3 | 2 | 2 | 2 | 2 | https://openai.com/api/pricing/ |
| GPT-5 Mini (Legacy) | OpenAI | 2 | 2 | 2 | 2 | 2 | 1 | https://openai.com/api/pricing/ |
| Claude Opus 5.5 | Anthropic | 3 | 3 | 3 | 3 | 3 | 3 | https://www.anthropic.com/pricing |
| Claude Sonnet 5.5 | Anthropic | 3 | 3 | 3 | 3 | 3 | 3 | https://www.anthropic.com/pricing |
| Claude Haiku 5.5 | Anthropic | 2 | 2 | 2 | 1 | 2 | 1 | https://www.anthropic.com/pricing |
| Gemini 3.1 Pro | Google | 3 | 3 | 3 | 3 | 3 | 3 | https://ai.google.dev/gemini-api/docs/pricing |
| Gemini 3.8 Flash | Google | 2 | 3 | 3 | 2 | 3 | 2 | https://ai.google.dev/gemini-api/docs/pricing |
| Gemini 2.5 Flash-Lite | Google | 1 | 2 | 2 | 1 | 1 | 1 | https://ai.google.dev/gemini-api/docs/pricing |
| Mistral Large 4 | Mistral | 3 | 3 | 3 | 2 | 2 | 2 | https://mistral.ai/pricing |
| Mistral Small 4 | Mistral | 2 | 2 | 2 | 1 | 2 | 1 | https://mistral.ai/pricing |
| Ministral 3 (3B) | Mistral | 1 | 1 | 1 | 1 | 1 | 1 | https://mistral.ai/pricing |
| DeepSeek V4 Pro (Peak) | DeepSeek | 3 | 3 | 3 | 3 | 2 | 2 | https://api-docs.deepseek.com/quick_start/pricing |
| DeepSeek V4.1 Flash (Peak) | DeepSeek | 2 | 2 | 2 | 2 | 2 | 1 | https://api-docs.deepseek.com/quick_start/pricing |
| DeepSeek V4.1 Flash (Off-Peak) | DeepSeek | 1 | 2 | 2 | 1 | 1 | 1 | https://api-docs.deepseek.com/quick_start/pricing |
The former Groq Llama entries are retained in the pricing catalogue only as unavailable historical identifiers. Groq lists shutdown on Aug 16, 2026 for `llama-3.1-8b-instant` and `llama-3.3-70b-versatile`; those entries have no verified current prices and are excluded from model selection and optimizer candidates.

## Groq pricing candidates awaiting task-quality review

These candidates have verified current prices and provider IDs, but remain withheld from automatic recommendations until their task-specific quality evidence is reviewed. Pricing and availability do not establish equivalent quality.

| Model | Status | Internal ID | Provider API ID | Official model source |
| --- | --- | --- | --- | --- |
| GPT-OSS 120B | Active; recommendation review required | `groq-gpt-oss-120b` | `openai/gpt-oss-120b` | https://console.groq.com/docs/model/openai/gpt-oss-120b |
| GPT-OSS 20B | Active; recommendation review required | `groq-gpt-oss-20b` | `openai/gpt-oss-20b` | https://console.groq.com/docs/model/openai/gpt-oss-20b |
| Qwen 3.8 27B | Preview; recommendation review required | `groq-qwen-3.8-27b` | `qwen/qwen3.8-27b` | https://console.groq.com/docs/model/qwen/qwen3.8-27b |

## Where Judgment Was Required

1. **Legacy models (GPT-4o, GPT-4.1) placed at Tier 2 for Chat/Code/Agentic:** While GPT-4o and GPT-4.1 were frontier when launched, current generation flagships and top mid-tiers outperform them at equal or lower prices. Keeping them at Tier 2 avoids telling users to stay on expensive legacy endpoints when newer models beat them on both cost and quality.
2. **Claude Sonnet 5.5 placed at Tier 3 across all tasks:** Provider positioning and common developer practice place Sonnet alongside Opus for day-to-day production frontier tasks at half the price, making it the primary defensible right-sizing recommendation from Opus.
3. **DeepSeek V4.1 Flash Off-Peak downgraded to Tier 1 for latency-sensitive Chat/Code:** Same underlying weights as Peak Flash, but because off-peak scheduling introduces queuing/time-window constraints, we conservatively mark it Tier 1 for interactive tasks and Tier 2 for async classification/summarisation.
4. **Smart routing splits by task type:** Assumed easy-request splits (75% classification, 60% summarisation, 55% chat, 45% RAG, 30% code, 20% agentic) reflect conservative production engineering priors—low for compounding multi-step agents, high for repetitive labeling—and are shown transparently on every waterfall card.
