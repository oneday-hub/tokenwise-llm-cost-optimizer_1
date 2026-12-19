# Go-To-Market Plan (GTM)

## Exact Target User

**Head of Engineering, CTO, or Founding Engineer at a Seed–Series B B2B SaaS company (10–80 employees) spending $3,000–$40,000/month on LLM APIs.** They launched an AI feature 6–18 months ago on a single frontier model, never revisited prompt caching or routing, and have no dedicated FinOps or ML infra engineer.

## The Moment They Need TokenWise

Their monthly OpenAI or Anthropic invoice just crossed a psychological threshold (often $5k, $10k, or $25k/mo) right before a board meeting or CFO budget review. That night they search *"how to cut OpenAI API bill"*, *"prompt caching vs batch API savings"*, *"cheaper alternative to GPT-4o / Claude Opus"*, or *"LLM cost calculator"*.

## Where They Spend Time Online

- **Communities:** Hacker News (`Show HN`), r/LocalLLaMA, r/SaaS, indie SaaS founders Slacks, and Latka / Lenny's Slack communities.
- **Newsletters:** TLDR AI, Ben's Bites, The Rundown AI, Latent Space, and Pragmatic Engineer.
- **Discord servers:** OpenAI Developers, Anthropic Dev, Cursor/DevTools builders, and Supabase community.
- **X (Twitter) lists:** Applied AI founders, FinOps/cloud cost operators, and open-weight inference engineers (Groq, vLLM, DeepSeek benchmarks).

## First 100 Users in 30 Days ($0 Paid Budget)

1. **Days 1–5 (Direct Seed, ~20 users):** Send TokenWise directly to 25 founder/CTO contacts (plus the three interviewees) with a personalized teardown of a representative workload screenshot. Ask for brutally honest feedback on trust and model tiers.
2. **Days 6–14 (`Show HN` + X Breakdown Thread, ~50 users):** Publish a data-driven post: *"We audited 3 real LLM stacks without double-counting caching & batch — here's where the money actually goes."* Link straight to a live public `/report/[id]` example so visitors see the output before touching the form.
3. **Days 15–22 (Newsletter & Community Drops, ~20 users):** Pitch the free calculator as a "Tool of the Week" to TLDR AI, Ben's Bites, and Latent Space, and share a transparent open pricing-table post in Discord dev channels (zero sales pitch, lead with the `PRICING_SOURCES.md` methodology).
4. **Days 23–30 (Share-Loop Compounding, ~10+ users):** Every generated public `/report/[id]` URL carries a dynamic Open Graph PNG showing exact annual savings—engineered specifically for founders pasting *"we just found $48k/yr"* into Slack `#engineering` or X.

## One Distribution Channel Only Meterline Could Use

**Invoice-backed outbound teardowns via Meterline's existing routing gateway telemetry and sales pipeline.** Because Meterline already processes committed-use API traffic across providers, Meterline can publish anonymized quarterly *"State of LLM Waste"* benchmarks (e.g., % of classification traffic accidentally hitting frontier models) and email every dormant prospect a pre-filled TokenWise report link tailored to their stated stack.

## Good Week-1 Numbers

- **250+** unique visitors
- **80+** completed cost calculations (≥32% visitor → calculation rate)
- **15+** saved reports with work email (≥18% calculation → lead rate)
- **5+** public `/report/[id]` links opened by a second unique visitor (viral Slack/X sharing signal)
- **2–3** qualified >$1,000/mo savings leads booking a Meterline review call
