# Build Log

> Note: Honest entries only—matching actual git commits across your 6-day window. Update Days 2–6 as you push daily commits and fill in your real customer conversations & deployment link.

## Day 1 — 2026-12-19
**Hours worked:** 3
**Shipped today:** Scaffolded the complete TokenWise Next.js (App Router) + TypeScript + Tailwind CSS + shadcn/ui application from an empty repository. Researched and encoded current published pricing across 6 providers (OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, Groq open-weight Llama — 21 models total). Built the deterministic non-double-counting waterfall cost engine (`src/lib/cost-engine.ts`), Zod schemas, OpenAI plain-English intake route (`POST /api/intake`) with `$5/day` spend cap and Upstash Redis IP rate limiting, Supabase + Resend report saving route (`POST /api/reports`), public PII-stripped `/report/[id]` page with dynamic `opengraph-image.tsx`, Recharts lever breakdown & spend step-down charts, 16 passing Vitest unit tests, 3 Playwright E2E specs, GitHub Actions CI workflow, and core engineering/GTM/unit-economics documentation.
**Learned:** DeepSeek bills two primary model weights across peak vs off-peak UTC windows rather than three distinct sizes; modeling Peak vs Off-Peak separately reflects real pricing better than fabricating a third model. Also confirmed Zod v3.25 `.default()` creates separate `z.input` vs `z.output` types that must match React Hook Form's resolver type.
**Stuck on:** Production environment keys (Supabase, OpenAI, Resend, Upstash) are not yet wired into a deployed Vercel environment, and the 3 real customer interviews still need to be conducted and documented honestly.
**Tomorrow:** Wire Vercel deployment + Supabase schema + Resend domain, run live Lighthouse mobile audit, test real OpenAI intake prompts against edge cases, and begin scheduling real customer conversations.

## Day 2 — YYYY-MM-DD
**Hours worked:** 0
**Shipped today:** _Pending — update after Day 2 commits._
**Learned:** _Pending._
**Stuck on:** _Pending._
**Tomorrow:** _Pending._

## Day 3 — YYYY-MM-DD
**Hours worked:** 0
**Shipped today:** _Pending — update after Day 3 commits._
**Learned:** _Pending._
**Stuck on:** _Pending._
**Tomorrow:** _Pending._

## Day 4 — YYYY-MM-DD
**Hours worked:** 0
**Shipped today:** _Pending — update after Day 4 commits._
**Learned:** _Pending._
**Stuck on:** _Pending._
**Tomorrow:** _Pending._

## Day 5 — YYYY-MM-DD
**Hours worked:** 0
**Shipped today:** _Pending — update after Day 5 commits._
**Learned:** _Pending._
**Stuck on:** _Pending._
**Tomorrow:** _Pending._

## Day 6 — YYYY-MM-DD
**Hours worked:** 0
**Shipped today:** _Pending — update after Day 6 commits._
**Learned:** _Pending._
**Stuck on:** _Pending._
**Tomorrow:** _Pending._
