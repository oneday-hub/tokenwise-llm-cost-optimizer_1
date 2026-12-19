# TokenWise — LLM Cost Optimizer

TokenWise is a free, zero-login web app built for **Meterline** that helps software engineers, founders, and AI leads spot wasted LLM API spend in under 60 seconds. Visitors describe their workload in plain English (or enter exact volumes manually) and get an instant, deterministic breakdown across six providers covering model right-sizing, smart routing, prompt caching, batch pricing, and Meterline's flat 20% committed-capacity discount—without double-counting a single dollar.

- **Live Deployed URL:** _Add your Vercel deployment URL here after deploying (e.g., `https://tokenwise.vercel.app`)_
- **Demo Video:** _Add your Loom / YouTube demo video link here_
- **Screenshots:** _Capture and add 3+ screenshots (`public/screenshots/hero.png`, `results.png`, `shareable-report.png`) after running locally or deploying_

## Key Features

1. **Multi-line workload builder** across **6 providers** (OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, Groq open-weight Llama) and **21 models**, with flagship, mid-tier, and smallest tiers per provider plus automatic `localStorage` persistence and 3 quick presets.
2. **Plain-English AI intake** (`POST /api/intake`) powered by OpenAI structured JSON output, validated with Zod, displaying extracted fields with amber **Inferred** badges for user review *before* any cost is calculated, with graceful fallback to the manual form.
3. **Deterministic waterfall cost engine** (`src/lib/cost-engine.ts`) with strict non-double-counting order: model right-sizing → smart routing → prompt caching (on target model!) → batch API → optional Meterline 20% committed capacity.
4. **Screenshot-worthy results dashboard** (`/results`) with headline KPIs, Recharts lever breakdown and spend step-down charts, top-3 model comparisons, >$1,000/mo Meterline CTA, and honest <$50/mo "already efficient" state.
5. **Lead capture & abuse protection** (`POST /api/reports`) backed by Supabase PostgreSQL, Resend transactional emails, Upstash Redis sliding-window rate limiting, anti-bot honeypot, max input length, and a hard **$5/day LLM spend cap**.
6. **Public shareable report URLs** (`/report/[id]`) that strip email and company name automatically, with dynamic Open Graph images (`opengraph-image.tsx`) and Twitter/X card metadata.

## Quick Start

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env.local` and fill in the services you want enabled:

```bash
cp .env.example .env.local
```

| Variable | Required? | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_APP_URL` | Yes | Canonical base URL for share links, OG metadata, and emails |
| `OPENAI_API_KEY` | Optional | Enables plain-English intake; app falls back cleanly to manual form if omitted |
| `OPENAI_INTAKE_MODEL` | Optional | Defaults to `gpt-4o-mini` |
| `LLM_DAILY_SPEND_CAP_USD` | Optional | Hard daily cap for intake calls (defaults to `5`) |
| `NEXT_PUBLIC_SUPABASE_URL` | Optional | Supabase project URL for persistent report & lead storage |
| `SUPABASE_SERVICE_ROLE_KEY` | Optional | Server-only key used in Next.js Route Handlers (never exposed to browser) |
| `RESEND_API_KEY` | Optional | Sends transactional email with shareable report URL |
| `RESEND_FROM_EMAIL` | Optional | Verified sender address in Resend |
| `UPSTASH_REDIS_REST_URL` | Optional | Distributed IP rate limiting + daily LLM spend counter |
| `UPSTASH_REDIS_REST_TOKEN` | Optional | Token for Upstash Redis REST API |
| `NEXT_PUBLIC_METERLINE_BOOKING_URL` | Optional | Booking link shown to >$1,000/mo high-savings users |

If you enable Supabase, run [`supabase/schema.sql`](./supabase/schema.sql) in the Supabase SQL Editor.

### 3. Run locally

```bash
npm run dev
```

Open `http://localhost:3000`.

### 4. Verify & test

```bash
npm run typecheck
npm run lint
npm test          # Vitest unit tests (16 tests)
npm run build
npm run test:e2e  # Playwright end-to-end tests
```

### 5. Deploy to Vercel

1. Push this repository to GitHub.
2. Import the repo into Vercel (framework preset: Next.js).
3. Add the environment variables from `.env.example` in Vercel Project Settings.
4. Set `NEXT_PUBLIC_APP_URL` to your deployed `https://...` URL and redeploy.

## Decisions (5 Trade-offs)

1. **Deterministic engine with AI isolated strictly to plain-English intake:** Using an LLM to calculate costs or recommend models would risk hallucinated math and non-reproducible reports. Isolating OpenAI purely to JSON extraction keeps every dollar figure deterministic, unit-testable, and auditable.
2. **Conservative waterfall ordering instead of summing percentages:** Summing "50% batch + 90% caching + 80% downgrade" gives bogus triple-digit savings. Applying downgrade → routing → caching → batch → Meterline 20% sequentially on remaining spend produces lower headline numbers that senior engineers actually trust and share.
3. **Graceful fallbacks for optional infra (Supabase, Upstash, Resend, OpenAI):** While production deployments wire all four services, keeping clean server-side fallbacks (manual form for OpenAI, in-memory sliding window/cap for Upstash, `.tokenwise-data/reports.json` for Supabase) guarantees cold local clones and CI checks run zero-config without crashing.
4. **Separate Meterline 20% toggle off by default:** Bundling Meterline's assumed 20% committed-capacity discount into the default savings number would feel like sales fluff. Showing self-serve list-price savings first and placing Meterline on a transparent toggle builds credibility and makes the >$1,000/mo call-to-action earn its click.
5. **LocalStorage persistence + server recomputation on save:** Storing draft workloads in `localStorage` eliminates auth friction and survives reloads immediately. When a user saves a report, the server *ignores* any client-computed numbers and recomputes the entire report deterministically from validated inputs so shared links cannot be spoofed.
