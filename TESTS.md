# Automated Tests

TokenWise includes **16 Vitest unit tests** (exceeding the minimum 8: 10 on the pricing catalog and deterministic cost engine, 6 on LLM output validation and abuse guards) plus **3 Playwright end-to-end user journey tests**.

## How to Run

```bash
# Unit tests (Vitest)
npm test

# Watch mode
npm run test:watch

# End-to-end tests (Playwright — run after `npm run build`)
npm run test:e2e
```

## Test Inventory

### 1. Cost Engine & Pricing Catalog — `tests/unit/cost-engine.test.ts` (10 tests)

| # | Test | What it verifies |
| --- | --- | --- |
| 1 | `covers all 6 required providers with flagship, mid-tier, and smallest models` | Ensures OpenAI, Anthropic, Google, Mistral, DeepSeek, and Groq each have ≥3 models covering all 3 size tiers |
| 2 | `calculates exact per-million token input and output costs` | Exact base cost arithmetic for 1M requests on `gpt-4o` ($2,500 in + $5,000 out = $7,500) |
| 3 | `never double-counts prompt caching savings on a model recommended for replacement` | **Core non-double-counting proof:** verifies caching savings are computed on the post-downgrade target model (strictly less than replaced GPT-4o caching) and exact waterfall sum equals `current - optimizedList` |
| 4 | `respects 'must stay frontier' by keeping Tier 3 quality and disabling smart routing` | Keeps Tier 3 model and skips smart routing with explicit reason when quality requirement is `frontier` |
| 5 | `applies Anthropic cache-write overhead correctly and avoids negative caching savings` | Skips tiny prefixes below threshold and accurately deducts 5% cache-write surcharge ($2.50/1M) from Sonnet 5.5 read savings |
| 6 | `applies zero batch discount on providers without a batch API (DeepSeek)` | Ensures DeepSeek's lack of a batch API produces $0 batch savings and never yields negative cost |
| 7 | `does not invent fake savings for an already-efficient small-model workload` | Confirms lean Llama 3.1 8B workload triggers honest `minimal` band (<$50/mo) with $0 downgrade/routing |
| 8 | `applies Meterline 20% committed capacity discount strictly on remaining post-lever list spend` | Confirms 20% discount multiplies post-lever list spend, not original baseline spend |
| 9 | `returns up to 3 sorted model comparison options meeting the quality floor` | Verifies Top 3 table contains 3 eligible models sorted strictly ascending by monthly cost |
| 10 | `aggregates multi-line reports accurately across lines` | Confirms multi-line request counts, current cost sum, and `annual = monthly * 12` |

### 2. LLM Output Validation & Abuse Guards — `tests/unit/intake-schema.test.ts` (6 tests)

| # | Test | What it verifies |
| --- | --- | --- |
| 11 | `accepts valid structured JSON output and preserves inferredFields` | Validates realistic 2-line OpenAI extraction JSON with `inferredFields` preserved |
| 12 | `rejects hallucinated provider, negative token counts, and empty lines` | Proves invalid LLM payloads fail `intakeOutputSchema` safely before reaching the engine |
| 13 | `rejects prompt injection/oversized intake strings above max length` | Enforces 10–2,000 char bounds on plain-English intake requests |
| 14 | `rejects lead form submissions when anti-bot honeypot field is filled` | Blocks automated bots filling hidden `website` field while allowing clean human leads |
| 15 | `blocks IP requests exceeding sliding-window rate limit` | Verifies per-IP limiter allows requests up to threshold and blocks subsequent bursts |
| 16 | `enforces hard daily USD LLM spend cap before calling OpenAI` | Confirms requests exceeding the default `$5/day` cap are blocked prior to calling OpenAI |

### 3. End-to-End Journeys — `tests/e2e/optimizer.spec.ts` (3 tests)

1. **Full happy path:** Load preset → edit request count → reload page & verify `localStorage` persistence → inspect `/results` charts & Top 3 table → toggle Meterline -20% → submit post-results email → open public `/report/[id]` → assert email and company name are **absent** (PII stripped).
2. **Honest lean-stack path:** Load *Already-efficient stack* preset → navigate to `/results` → confirm *"Your stack is already efficient"* and the *"Register interest"* CTA appears with an explicit note that automated price monitoring is not active yet.
3. **Graceful AI fallback path:** Submit plain-English intake text → assert either clear fallback alert (when no API key is configured) or review banner renders without crashing.
