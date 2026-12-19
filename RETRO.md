# Retrospective

> Draft grounded in the initial build (`2026-12-19`). Update answers 1–5 with your own day-by-day observations, real prompt edge cases you test, and personal self-ratings before submitting.

## 1. The hardest bug you hit, and how you found it

The trickiest type bug appeared when running `tsc --noEmit` against `lead-capture-card.tsx` with React Hook Form v7 and Zod v3.25. I initially typed the form as `z.infer<typeof leadCaptureSchema>`, assuming `.default("")` fields behaved identically for inputs and outputs. TypeScript rejected the `zodResolver` assignment with an incompatible `ResolverOptions` mismatch because Zod exposes `.default("")` fields as `string | undefined` on input and `string` on output. I tried checking the form `defaultValues` first, thinking `monthlySpendBand` or `intent` was missing, before reading the full generic mismatch in the compiler output. Switching `LeadFormValues` to `z.input<typeof leadCaptureSchema>` fixed the mismatch cleanly without loosening strict mode or casting through `any`. On the domain side, double-checking Anthropic's prompt caching math caught a subtle edge case: naive caching formulas ignore cache-write surcharges (`1.25x` standard input on 5-minute TTL) and tiny prefix lengths below minimum thresholds, which can overstate savings for short prompts.

## 2. A decision you reversed during the week, and what changed your mind

My initial instinct was to include Meterline's flat 20% committed-capacity discount inside the primary headline savings number because larger dollar figures look more dramatic in screenshots and Open Graph previews. During implementation, I reversed that decision and defaulted the toggle to **off**, showing self-serve list-price savings first. What changed my mind was evaluating the tool from a skeptical CTO's perspective: if an engineer catches a vendor bundling a sales discount into an "audit," they immediately stop trusting the underlying token math and won't share the link in Slack. Keeping Meterline's 20% discount as a separate, clearly labeled toggle—and surfacing it prominently only when self-serve savings exceed `$1,000/mo`—makes the report feel honest rather than promotional. Similarly, for stacks saving under `$50/mo`, suppressing sales CTAs in favor of price-drop alerts respects the user's time.

## 3. How your intake prompt evolved

The earliest draft of the intake prompt allowed the LLM to output human-readable model names like `"Claude Sonnet"` or `"GPT-4"`, which broke deterministic catalog lookup whenever phrasing varied (for example, `"We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets"`). Without exact slug mapping and explicit `inferredFields`, the UI couldn't reliably resolve `modelId` or warn the user which numbers were guesses. I fixed this by embedding the exact `provider` + `modelId` catalog list in `INTAKE_SYSTEM_PROMPT`, adding explicit alias rules (`"GPT-4-class"` → `openai` / `gpt-4o`), forcing `"inferredFields"` to enumerate every estimated field, and adding a server-side sanitizer in `src/app/api/intake/route.ts` that aligns mismatched provider/model pairs before returning data for human review.

## 4. How you used AI coding tools

AI coding assistance was used to accelerate initial scaffolding, pricing-page lookup across six providers, component boilerplate, unit/E2E test drafts, and documentation structure. I intentionally did **not** trust AI blindly for: (a) double-counting logic in the waterfall cost engine, which I verified with explicit conservation assertions (`current - sum(levers) == optimizedList`) and non-double-counting tests; (b) Zod/React Hook Form type wiring, where compiler errors exposed the `z.infer` vs `z.input` mismatch that had been initially generated; and (c) pricing/interview integrity—refusing to fabricate customer conversations or past build-log entries. Having `typecheck`, `lint`, `vitest`, and `next build` run immediately after generation caught issues early and kept every decision auditable.

## 5. Self-rating (1 to 10)

- **Discipline (7/10):** Complete architecture, tests, and docs are in place, though multi-day commit cadence, live deployment verification, and real interviews still need to be executed across the 6-day window.
- **Code quality (8/10):** Strict TypeScript, pure deterministic cost engine separated from UI, shared Zod schemas across client and server, and zero lint errors or skipped assertions.
- **Design sense (8/10):** High-contrast tabular typography, screenshot-ready headline report card, clean responsive layout, and deliberate visual differentiation for inferred AI fields and honest lean-stack states.
- **Problem-solving (8/10):** Waterfall non-double-counting, Anthropic cache-write overhead, DeepSeek peak/off-peak modeling, and atomic `$5/day` spend reservation handle real-world edge cases cleanly.
- **Product thinking (8/10):** Keeping email capture strictly post-results, separating Meterline's 20% discount toggle, and designing PII-stripped public OG cards align directly with founder trust and viral sharing.
