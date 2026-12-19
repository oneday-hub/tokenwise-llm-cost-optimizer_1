# Architecture

## System Diagram

```mermaid
flowchart TD
    User["Visitor Browser (Next.js App Router)"]
    LS["Browser localStorage (Draft Persistence)"]
    IntakeAPI["POST /api/intake (Route Handler)"]
    RL["Upstash Redis Rate Limiter + $5/day Spend Cap"]
    OpenAI["OpenAI API (gpt-4o-mini, JSON mode)"]
    Engine["Pure Deterministic Cost Engine (src/lib/cost-engine.ts)"]
    ReportsAPI["POST /api/reports (Route Handler)"]
    Supabase["Supabase PostgreSQL (reports + leads)"]
    Resend["Resend Transactional Email"]
    PublicPage["GET /report/[id] (SSR, PII Stripped)"]
    OG["GET /report/[id]/opengraph-image (ImageResponse)"]

    User <-->|"Auto-save edits"| LS
    User -->|"Plain-English workload text"| IntakeAPI
    IntakeAPI -->|"Check IP limit & reserve budget"| RL
    IntakeAPI -->|"Structured JSON request"| OpenAI
    OpenAI -->|"JSON validated by Zod"| IntakeAPI
    IntakeAPI -->|"Extracted lines + inferredFields"| User
    User -->|"Approved workload inputs"| Engine
    Engine -->|"Instant /results breakdown"| User
    User -->|"Post-results email + workload"| ReportsAPI
    ReportsAPI -->|"Check IP limit & honeypot"| RL
    ReportsAPI -->|"Recompute deterministically"| Engine
    ReportsAPI -->|"Persist report + lead"| Supabase
    ReportsAPI -->|"Email share link"| Resend
    PublicPage -->|"Select public columns only"| Supabase
    OG -->|"Render dynamic PNG savings card"| Supabase
```

## Data Flow: Plain-English Input to Final Report

1. **Cold Arrival & Draft Hydration (`/`):** User lands on `/` with zero login required. They can choose a preset, enter manual values, or describe their stack in plain English. Form state syncs continuously to `localStorage`.
2. **Optional AI Extraction (`POST /api/intake`):**
   - Validates input length (10–2,000 chars) via Zod.
   - Enforces per-IP sliding-window rate limit (10 requests / 10 min via Upstash Redis, with in-memory fallback).
   - Reserves worst-case estimated token cost (`$0.002`) against the hard daily cap (`$5.00/day` default) *before* calling OpenAI.
   - Calls OpenAI with `temperature: 0`, `max_tokens: 900`, `response_format: { type: "json_object" }`, and a strict 12-second timeout.
   - Reconciles actual token spend back to the daily counter.
   - Parses JSON and validates strictly against `intakeOutputSchema`. Invalid/timed-out/disabled responses return structured fallback errors directing the user to the manual builder.
3. **Human Review Gate:** Extracted lines populate the manual form with amber **Inferred** badges on every estimated/mapped field. Live preview math is deliberately paused until the user reviews or approves the extracted fields.
4. **Deterministic Cost Engine (`src/lib/cost-engine.ts`):** Pure TypeScript function applies 5 levers in fixed waterfall order (downgrade → routing → caching → batch → Meterline 20%), returning per-line breakdowns, top-3 eligible alternatives, and totals.
5. **Lead Capture & Shareable Report (`POST /api/reports` → `/report/[id]`):**
   - User sees full results first on `/results`.
   - Submitting email/company/role/spend-band hits `POST /api/reports` (honeypot + IP rate limit + Zod validation).
   - Server **recomputes** the entire report from validated workload inputs to prevent tampered totals.
   - Stores report & lead separately in Supabase PostgreSQL (RLS denies anonymous direct reads/writes).
   - Sends transactional link email via Resend.
   - `/report/[id]` fetches only `id, title, report_json, created_at`—never email, company name, role, or IP hash—and generates a dynamic 1200×630 OG PNG image via `next/og`.

## Why This Stack

- **Next.js (App Router) + TypeScript:** Single deployment unit unifying SSR shareable report pages, dynamic Open Graph image generation, and server-side API Route Handlers so secrets never touch the client bundle. Strict TypeScript guarantees schema alignment across pricing catalog, cost engine, API handlers, and UI forms.
- **Tailwind CSS + shadcn/ui (Radix primitives):** Accessible keyboard-navigable selects, sliders, switches, and tabs without heavy component-library bloat, helping hit mobile Lighthouse targets (Performance ≥85, Accessibility ≥90, Best Practices ≥90).
- **React Hook Form + Zod:** Zero-boilerplate field arrays for multi-line workloads, shared schemas across client validation and server API boundaries.
- **Recharts:** Lightweight responsive SVG charts for lever breakdowns and spend step-downs.
- **Supabase PostgreSQL, Upstash Redis, Resend, OpenAI:** Standard production serverless stack with generous free tiers and zero DevOps overhead on Vercel.

## Bounding LLM Cost and Latency

- **Hard `$5/day` spend cap:** Enforced server-side before every OpenAI call using atomic Redis `INCRBY` (micro-USD integers) with 48h TTL and post-call reconciliation from `completion.usage`.
- **Cheap, fast model choice:** `gpt-4o-mini` ($0.15 in / $0.60 out per 1M) costs ~$0.0005 per intake call—up to ~10,000 calls inside $5/day even at theoretical max.
- **Strict request limits:** 2,000-character max input, `max_tokens: 900`, `maxRetries: 0`, `timeout: 12_000ms`, and 10 requests per 10 minutes per IP.
- **Zero retries on timeout/failure:** Fails fast and falls back cleanly to the deterministic manual form so user latency never stalls.

## What I'd Change to Handle 10,000 Reports a Day

1. **Content-hash report caching:** Deduplicate identical workload payloads with a SHA-256 key so viral HN/Twitter traffic sharing preset audits hits CDN/Redis instead of re-inserting duplicate DB rows.
2. **Edge caching + immutable OG images:** Set `Cache-Control: public, s-maxage=86400, stale-while-revalidate` on `/report/[id]` and cache generated OG PNGs in Vercel Blob/R2 keyed by report ID + pricing version.
3. **Async email queue:** Move Resend delivery off the request path into a background queue (Inngest / Upstash QStash) with retries and dead-letter handling so lead submissions return in <100ms.
4. **Structured database read replicas & partitioning:** Move lead analytics to a read-only warehouse/Metabase view and partition `reports` by month with retention rules for un-emailed drafts.
5. **Cloudflare Turnstile on spikes + abuse alerts:** Add invisible Turnstile only when IP velocity spikes (keeping normal UX frictionless) and wire Slack/PagerDuty alerts when daily LLM spend passes 70% of cap.
