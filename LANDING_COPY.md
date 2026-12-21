# Landing Copy

## Hero Headline (9 words — limit: ≤10)

> Stop overpaying frontier prices for routine LLM calls.

## Hero Subheadline (22 words — limit: ≤25)

> Describe your AI workload and get an instant, deterministic breakdown across six providers—covering right-sizing, prompt caching, batch pricing, and smart routing.

## Primary CTA Copy

- **Main button (in calculator bar):** `See full cost breakdown`
- **Review-gated AI button:** `Approve & calculate savings`
- **Header button:** `Audit spend`
- **Post-results high-savings CTA (>$1,000/mo):** `Save & talk to Meterline`
- **Post-results lean-stack CTA (<$50/mo):** `Register interest` in future provider-price updates. Automated monitoring and notifications are not active yet.

## Social Proof Block *(Illustrative / Mocked)*

> *Note: Explicitly labeled as mocked/illustrative in the UI (`Illustrative examples (mocked)` badge).*

- *"We realized 65% of our nightly tagging job was hitting a frontier chat model with zero batching. Seeing the waterfall step-down got finance sign-off in one afternoon."* — Example CTO, Series A SaaS (`-$4,200/mo identified`)
- *"The fact that it refuses to double-count prompt caching on a model it already swapped out is why I actually shared the link in Slack."* — Example Staff Engineer, DevTools (`Zero fake savings`)
- *"Our support bot runs with a massive system prompt. Pairing cache hits with routing cut our unit cost per ticket by more than half."* — Example Head of AI, Support Ops (`-58% list-price spend`)

## FAQ (5 Real Questions)

1. **Is my data stored?**
   Nothing is saved on our servers while you explore or calculate. Your workload stays in browser `localStorage` unless you explicitly enter your email to generate a shareable link—and even then, public report URLs strip your email and company name automatically.
2. **How accurate is this?**
   Every price comes directly from official provider pricing pages checked on 2026-12-19, and every calculation is deterministic TypeScript math. Real production bills still vary with cache hit rates, long-context tiers, and retry volume, so treat this as a transparent directional audit before running a 50-prompt eval.
3. **Where is AI actually used in TokenWise?**
   Only in one place: converting your plain-English workload description into structured fields for your review. Cost math, model selection, caching, batch, and routing calculations never touch an LLM.
4. **What happens if AI intake fails or hits its daily cap?**
   TokenWise caps daily AI intake spend at $5/day and enforces IP rate limiting. If the key is missing, rate-limited, times out, or returns invalid JSON, nothing breaks and nothing is estimated—you fall straight back to the manual form with a clear message.
5. **How does Meterline's 20% committed capacity discount work?**
   Meterline sells committed-use API capacity at an assumed flat 20% off list price and runs a routing gateway. We always show list-price self-serve savings first, and keep Meterline's 20% discount as a separate toggle so you can audit both figures honestly.
