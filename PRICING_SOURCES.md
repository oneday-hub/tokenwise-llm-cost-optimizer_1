# Pricing Sources and Calculation Assumptions

Prices below are **USD per 1,000,000 text tokens** and were checked against official provider documentation on **2026-12-20**. They are the inputs to `src/lib/pricing.ts`; taxes, regional modifiers, image/audio tokens, service tiers, and negotiated rates are excluded unless a row says otherwise.

## How estimates treat caching and batch

- The engine applies a model's long-context price to the entire request when its input-token count is above that model's published threshold. The maximum context window is stored separately.
- A 5% cache-write share (one write per 20 reuse requests) is an explicit **scenario assumption** for models where the rate is available. It is not provider telemetry. For small monthly volumes, the model assumes at least one cache write. Cache hits are best-effort on several providers, so actual savings can be lower; compare with usage reports.
- The app does not estimate cache savings if a minimum prefix length, cache-read price, write rate, or storage duration is unknown. For Gemini explicit context caching, hourly storage is priced but no TTL is supplied by the workload form, so cache savings are intentionally omitted.
- When batch and caching are explicitly documented to stack, cache savings are calculated first and the batch discount is then applied to that post-cache batch traffic. Otherwise, the app uses separate request groups and applies caching only to non-batch traffic. An unknown stacking rule is treated as non-stacking.
- Prices are list rates. A displayed monthly value is a deterministic estimate from the user's token and request counts, not a provider invoice prediction.

## OpenAI

Source: [API pricing](https://developers.openai.com/api/docs/pricing), [prompt caching](https://developers.openai.com/api/docs/guides/prompt-caching), and linked model pages. GPT-6 models have a 1,050,000-token context window; long pricing begins **above 272,000 input tokens**, including cached input.

| Model / API ID | Standard input / output | Cached input | Cache write | Retention / cache minimum | Batch |
| --- | ---: | ---: | ---: | --- | --- |
| GPT-6.3 Astra (`gpt-6.3-astra`) | $8 / $40; long: $16 / $60 | $0.40; long: $0.80 | $10 / $1M at 30m; $20 at 12h. Long: $20 / $40 | 30m or 12h; 1,024-token prefix minimum | 50%; stacking with cache is unverified, modeled on separate requests |
| GPT-6.2 Sol (`gpt-6.2-sol`) | $2 / $10; long: $4 / $15 | $0.10; long: $0.20 | $2.50 / $1M at 30m; $5 at 12h. Long: $5 / $10 | 30m or 12h; 1,024-token prefix minimum | 50%; stacking with cache is unverified, modeled on separate requests |
| GPT-6 Luna (`gpt-6-luna`) | $0.10 / $0.50; long: $0.20 / $0.75 | $0.01; long: $0.02 | $0.125 / $1M at 30m; $0.25 at 12h. Long: $0.25 / $0.50 | 30m or 12h; 1,024-token prefix minimum | 50%; stacking with cache is unverified, modeled on separate requests |
| GPT-4o (legacy) (`gpt-4o`) | $2.50 / $10 | $1.25 | Write rate and cache minimum not modeled | Deprecated; retained for old workload IDs | Not recommended for new workloads |
| GPT-4.1 (legacy) (`gpt-4.1`) | $2 / $8 | $0.50 | Standard input on write; no cache estimate for deprecated model | Deprecated; scheduled shutdown Jan 14, 2027 | Not recommended for new workloads |
| GPT-5 mini (legacy) (`gpt-5-mini`) | Historical $0.25 / $2 | Historical $0.025 | Unavailable after shutdown | Shut down Dec 11, 2026; historical record only | Unavailable |

The OpenAI cache-write prices are total write rates, not an extra surcharge. Cache writes, cache reads, and ordinary input tokens use their applicable per-token rates. Models marked legacy are not optimizer candidates.

## Anthropic

Source: [Claude API pricing](https://platform.claude.com/docs/en/about-claude/pricing) and [prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching). The listed models have a 1M context window; Haiku 5.5 switches rates above 100,000 input tokens. Cache prefix minimum: 512 tokens.

| Model / API ID | Standard input / output | Cached input | Cache write | Retention | Batch |
| --- | ---: | ---: | ---: | --- | --- |
| Claude Opus 5.5 | $4 / $20 | $0.20 | $5 / $1M at 5m; $8 at 1h | 5m or 1h | 50%; provider says cache modifiers stack |
| Claude Sonnet 5.5 | $2 / $10 | $0.10 | $2.50 / $1M at 5m; $4 at 1h | 5m or 1h | 50%; provider says cache modifiers stack |
| Claude Haiku 5.5, up to 100K | $0.10 / $0.50 | $0.01 | $0.125 at 5m; $0.20 at 1h | 5m or 1h | 50%; cache stacks |
| Claude Haiku 5.5, over 100K | $0.50 / $2.50 | $0.05 | $0.625 at 5m; $1 at 1h | 5m or 1h | 50%; cache stacks |

## Google Gemini

Source: [Gemini API pricing](https://ai.google.dev/gemini-api/docs/pricing) and [context caching](https://ai.google.dev/gemini-api/docs/caching). These entries model paid explicit context caching: cache creation uses the standard input rate, reads use the cached-input price, and cached tokens also incur hourly storage. The workload form does not collect cache TTL, so storage-bearing cache savings are not estimated.

| Model / API ID | Standard input / output | Cached input | Storage | Context / minimum | Batch |
| --- | ---: | ---: | ---: | --- | --- |
| Gemini 3.1 Pro Preview (`gemini-3.1-pro-preview`) | $2 / $12 through 200K; $4 / $18 above | $0.20 / $0.40 by threshold | $4.50 / 1M tokens-hour | 1M context; 4,096-token cache minimum | 50% |
| Gemini 3.8 Flash (`gemini-3.8-flash`) | $0.75 / $3.75 through Dec 31, 2026; $1.50 / $7.50 from Jan 1, 2027 | $0.075 through Dec 31; $0.15 from Jan 1 | $0.50 / 1M tokens-hour through Dec 31; $1 from Jan 1 | 1M context; 4,096-token cache minimum | 50% |
| Gemini 2.5 Flash-Lite (`gemini-2.5-flash-lite`) | $0.10 / $0.40 | $0.01 | $1 / 1M tokens-hour | 1M context; 2,048-token cache minimum | 50% |

Gemini 3.1 Pro is a preview and is excluded from automatic recommendations. Gemini's dated price changes are shown because this catalogue was checked before the Jan 1, 2027 price change.

## Mistral

Source: [inference pricing](https://docs.mistral.ai/inference/pricing), [prompt caching](https://docs.mistral.ai/inference/conversations/advanced/prompt-caching), and [batch FAQ](https://docs.mistral.ai/resources/faq). Prices are global endpoint list rates; supported regional inference endpoints add 10%.

| Model / API ID | Standard input / output | Cached input | Write / minimum | Batch |
| --- | ---: | ---: | --- | --- |
| Mistral Large 4 (`mistral-large`) | $0.70 / $2.10 | $0.07 | Standard input on write; 64-token cache minimum | 50%; stacking with cache is unverified, modeled on separate requests |
| Mistral Small 4 (`mistral-small-2603`) | $0.15 / $0.60 | Not listed | Cache capability not modeled | 50% |
| Ministral 3 3B (`ministral-3b-2512`) | $0.10 / $0.10 | Not listed | Cache capability not modeled | 50% |

## DeepSeek

Source: [models and pricing](https://api-docs.deepseek.com/quick_start/pricing), [context caching](https://api-docs.deepseek.com/guides/kv_cache/), and [supported model IDs](https://api-docs.deepseek.com/api/list-models/). Both models have a 1M context window. The IDs accepted by the API differ from the internal TokenWise IDs for Flash.

| Internal ID / API ID | Standard input / output | Cache hit | Batch / cache limits |
| --- | ---: | ---: | --- |
| `deepseek-v4-pro` / `deepseek-v4-pro` (V4-Pro-0813) | Peak $1.32 / $3.96; off-peak $0.66 / $1.98 | Peak $0.044; off-peak $0.022 | No batch. Cache hits are best-effort; minimum prefix and write frequency are not modeled |
| `deepseek-v4.1-flash` / `deepseek-flash` (V4.1-Flash-1214) | Peak $0.30 / $1.20; off-peak $0.15 / $0.60 | Peak $0.006; off-peak $0.003 | No batch. Cache hits are best-effort; minimum prefix and write frequency are not modeled |

## Groq

Sources: official [model pages](https://console.groq.com/docs/models), [batch API](https://console.groq.com/docs/batch), [prompt caching](https://console.groq.com/docs/prompt-caching), and [deprecation notices](https://console.groq.com/docs/deprecations). Prices are USD per 1M tokens. Both GPT-OSS models have a 131,072-token context limit. Batch is 50% off and does not stack with cache pricing. Cache minimum varies from 128 to 1,024 tokens by model, so no cache savings are estimated without a model-specific verified threshold.

| Model / API ID | Standard input / output | Cached input | Write | Batch / status |
| --- | ---: | ---: | --- | --- |
| GPT-OSS 120B / `openai/gpt-oss-120b` | $0.33 / $0.71 | $0.17 | Standard input on write; no surcharge | 50%; active, recommendation review required |
| GPT-OSS 20B / `openai/gpt-oss-20b` | $0.17 / $0.36 | $0.09 | Standard input on write; no surcharge | 50%; active, recommendation review required |
| Qwen 3.8 27B / `qwen/qwen3.8-27b` | $0.80 / $4.00 | Not verified | Not verified | Batch/cache unknown; preview, recommendation review required |
| `llama-3.3-70b-versatile` | Unknown | Unknown | Unknown | Shut down Aug 16, 2026; historical identifier only |
| `llama-3.1-8b-instant` | Unknown | Unknown | Unknown | Shut down Aug 16, 2026; historical identifier only |
| `meta-llama/llama-4-maverick-17b-128e-instruct` | Unknown | Unknown | Unknown | Shut down Mar 9, 2026; historical identifier only |

Deprecated Groq prices are `null` in the catalogue. Older quoted values are not presented as current pricing and cannot produce a cost estimate.

## Meterline committed capacity (assumption)

The engine applies a flat 20% discount after the self-serve levers, per `METERLINE_DISCOUNT_RATE = 0.2`. This is an assignment assumption, not a verified provider rate.
