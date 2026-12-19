# Pricing Sources

All prices are **USD per 1,000,000 tokens (1M)** verified against official provider pricing pages on **2026-12-19**. These exact values power `src/lib/pricing.ts`.

## OpenAI
- `gpt-6.3-astra`: input $8.00 / output $40.00 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-19
  - Prompt caching: automatic write (no surcharge) / read $0.40 per 1M tokens — Batch API: 50% off standard rates — https://openai.com/api/pricing/ — checked 2026-12-19
- `gpt-6.2-sol`: input $2.00 / output $10.00 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-19
  - Prompt caching: automatic write (no surcharge) / read $0.10 per 1M tokens — Batch API: 50% off — https://openai.com/api/pricing/ — checked 2026-12-19
- `gpt-6-luna`: input $0.10 / output $0.50 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-19
  - Prompt caching: automatic write (no surcharge) / read $0.01 per 1M tokens — Batch API: 50% off — https://openai.com/api/pricing/ — checked 2026-12-19
- `gpt-4o` (legacy baseline): input $2.50 / output $10.00 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-19
  - Prompt caching: read $1.25 per 1M tokens — Batch API: 50% off — https://openai.com/api/pricing/ — checked 2026-12-19
- `gpt-4.1` (legacy baseline): input $2.00 / output $8.00 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-19
  - Prompt caching: read $0.50 per 1M tokens — Batch API: 50% off — https://openai.com/api/pricing/ — checked 2026-12-19
- `gpt-5-mini` (legacy baseline): input $0.25 / output $2.00 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-19
  - Prompt caching: read $0.025 per 1M tokens — Batch API: 50% off — https://openai.com/api/pricing/ — checked 2026-12-19

> Note: OpenAI GPT-6 rates above reflect the short-context tier (≤272K input tokens). Prompts exceeding 272K tokens incur higher long-context rates.

## Anthropic
- `claude-opus-5-5`: input $4.00 / output $20.00 per 1M tokens — https://www.anthropic.com/pricing — checked 2026-12-19
  - Prompt caching: write (5-min TTL) $5.00 / read $0.20 per 1M tokens — Batch API: 50% off (stacks with caching) — https://www.anthropic.com/pricing — checked 2026-12-19
- `claude-sonnet-5-5`: input $2.00 / output $10.00 per 1M tokens — https://www.anthropic.com/pricing — checked 2026-12-19
  - Prompt caching: write (5-min TTL) $2.50 / read $0.10 per 1M tokens — Batch API: 50% off (stacks with caching) — https://www.anthropic.com/pricing — checked 2026-12-19
- `claude-haiku-5-5` (≤100K tokens): input $0.10 / output $0.50 per 1M tokens — https://www.anthropic.com/pricing — checked 2026-12-19
  - Prompt caching: write (5-min TTL) $0.125 / read $0.01 per 1M tokens — Batch API: 50% off (stacks with caching) — https://www.anthropic.com/pricing — checked 2026-12-19

## Google (Gemini)
- `gemini-3.1-pro`: input $2.00 / output $12.00 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-19
  - Context caching: read $0.20 per 1M tokens (~90% off input, hourly storage fee excluded) — Batch API: 50% off — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-19
- `gemini-3.8-flash`: input $0.75 / output $3.75 per 1M tokens (introductory rate through Dec 31, 2026; standard $1.50/$7.50 starting Jan 1, 2027) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-19
  - Context caching: read $0.075 per 1M tokens — Batch API: 50% off — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-19
- `gemini-2.5-flash-lite`: input $0.10 / output $0.40 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-19
  - Context caching: read $0.01 per 1M tokens — Batch API: 50% off — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-19

## Mistral
- `mistral-large-4`: input $0.70 / output $2.10 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-19
  - Prompt caching: read $0.07 per 1M tokens — Batch API: 50% off — https://mistral.ai/pricing — checked 2026-12-19
- `mistral-small-4`: input $0.15 / output $0.60 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-19
  - Prompt caching: not modeled (variable endpoint support) — Batch API: 50% off — https://mistral.ai/pricing — checked 2026-12-19
- `ministral-3-3b`: input $0.10 / output $0.10 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-19
  - Prompt caching: not supported — Batch API: 50% off — https://mistral.ai/pricing — checked 2026-12-19

## DeepSeek
- `deepseek-v4-pro` (Peak UTC): input $1.32 / output $3.96 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-19
  - Context caching: cache hit $0.044 per 1M tokens — No Batch API — Off-peak windows cost 50% less — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-19
- `deepseek-v4.1-flash` (Peak UTC): input $0.30 / output $1.20 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-19
  - Context caching: cache hit $0.006 per 1M tokens — No Batch API — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-19
- `deepseek-v4.1-flash-offpeak` (Off-Peak UTC window): input $0.15 / output $0.60 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-19
  - Context caching: cache hit $0.003 per 1M tokens — No Batch API — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-19

> Note: DeepSeek publishes two primary model weights billed at peak vs off-peak UTC rates rather than three separate parameter sizes. Modeling the off-peak window separately lets async workloads see real savings without inventing a third model.

## Groq (Open-Weight Llama)
- `llama-3.3-70b-versatile`: input $0.59 / output $0.79 per 1M tokens — https://groq.com/pricing — checked 2026-12-19
  - Batch API: 50% off — Prompt caching: not modeled conservatively — https://groq.com/pricing — checked 2026-12-19
- `llama-4-maverick-17b-128e`: input $0.20 / output $0.60 per 1M tokens — https://groq.com/pricing — checked 2026-12-19
  - Batch API: 50% off — https://groq.com/pricing — checked 2026-12-19
- `llama-3.1-8b-instant`: input $0.05 / output $0.08 per 1M tokens — https://groq.com/pricing — checked 2026-12-19
  - Batch API: 50% off — https://groq.com/pricing — checked 2026-12-19

## Meterline Committed Capacity (Assumed)
- Flat **20% discount** applied after all self-serve list-price levers (`METERLINE_DISCOUNT_RATE = 0.2`), per assignment specification. Displayed separately from self-serve savings.
