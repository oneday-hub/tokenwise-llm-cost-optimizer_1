# TokenWise — Development Log

**Project:** TokenWise — LLM Cost Optimizer

**Repository:** `tokenwise-llm-cost-optimizer`

**Log updated:** December 21, 2026

**Purpose:** Record engineering decisions, implementation notes, verification evidence, and unresolved work. This log complements `BUILD_LOG.md`, which records the day-by-day build summary.

> **Evidence policy:** Entries below reflect work and test results reported during development. No unverified production deployment, customer interview, email delivery, or hosted integration is presented as complete. Where working hours or exact dates were not recorded, they are intentionally omitted.

---

## Product direction

TokenWise helps teams estimate monthly LLM API spend and understand potential cost optimizations across providers. The application is designed around deterministic cost calculations, explainable optimization steps, explicit assumptions, and shareable reports.

The product separates AI-assisted workload extraction from financial calculation: the OpenAI integration is used to parse plain-language workload descriptions into structured fields; validated workload data is then processed by the deterministic cost engine.

## Development entries

### December 19, 2026 — Initial application foundation

- Established the Next.js App Router, React, TypeScript, and Tailwind CSS application.
- Built the first version of the model pricing catalogue and deterministic cost engine.
- Added workload schemas and the plain-language intake route.
- Added report generation, report-sharing routes, and initial visualizations.
- Established unit-test and Playwright test infrastructure and initial project documentation.

**Engineering decisions recorded:**

- Keep cost calculation deterministic rather than asking an LLM to calculate prices.
- Validate extracted workload fields before they enter the calculator.
- Model optimization as a sequential waterfall so that savings are not double-counted.

### December 20, 2026 — Workload and recommendation hardening

- Removed automatic sample-workload behavior for new users; examples are selected explicitly.
- Improved workload validation and handling of incomplete drafts.
- Continued refinement of model pricing and model recommendations.
- Added quality-evidence context to model recommendations and preserved honest states when a qualifying alternative is unavailable.
- Implemented the server-side daily AI spending guard and improved mobile navigation.
- Clarified price-alert messaging so that registering interest is not represented as active automated monitoring.

**Engineering decisions recorded:**

- A new user should not see fabricated or pre-populated workload usage presented as their own.
- AI-extracted fields must be reviewable before calculation.
- Recommendations should communicate evidence limitations and quality trade-offs rather than imply guarantees.
- A low-savings result is valid and should be shown honestly.

### December 21, 2026 — Report persistence, security, and verification

#### Report persistence and sharing

- Added production-safe report-storage behavior: local JSON persistence is for local development/demo use, while production requires configured Supabase storage.
- Distinguished unavailable storage from a report that genuinely does not exist.
- Added public report recovery behavior and kept private lead data out of the public report projection.
- Updated social-preview hostname generation to use the configured application base URL.

#### Atomic report and lead creation

- Added the PostgreSQL function `public.save_report_and_lead` to insert a report and its associated lead in one database transaction.
- Enabled Row Level Security on the report and lead tables.
- Restricted direct anonymous/authenticated access and limited function execution to the server-side role.
- Applied the schema in Supabase and configured local application credentials in `.env.local`.
- Verified a real report/lead save through the local application.
- Ran a deliberate invalid-lead test and observed zero matching report rows and zero matching lead rows afterward, confirming rollback of the report insert when the lead insert fails.

#### Dependency security remediation

The following dependency updates were installed and verified in the local dependency tree:

| Package | Verified version |
|---|---:|
| Next.js | `15.5.31` |
| PostCSS | `8.5.35` |
| OpenAI SDK | `6.49.0` |
| Zod | `4.6.7` |
| Vitest | `4.1.12` |
| `@vitest/mocker` | `4.1.12` |

- Added a root-level npm override to ensure the patched PostCSS version is used throughout the dependency tree.
- Upgraded OpenAI and Zod after checking the installed SDK and resolver compatibility.
- Upgraded Vitest after npm 10 encountered a dependency-tree installation error; npm 11.19.0 completed the installation.
- Updated the Vitest/Vite JSX transformation configuration to use Oxc's automatic React JSX runtime. The initial esbuild-only setting did not work because Vite 7 selected Oxc; the corrected configuration restored the component test.
- The full `npm audit` reported zero vulnerabilities after the dependency updates.

#### Local verification evidence

The following results were observed after the dependency updates:

| Check | Result |
|---|---|
| `npm audit` | 0 vulnerabilities |
| `npm run typecheck` | Passed |
| `npm run test` | 88 tests passed across 11 files |
| `npm run lint` | 0 errors; 5 warnings remain |
| `npm run build` | Passed |
| `npx playwright test --workers=1` | 8 tests passed |

The E2E suite showed intermittent navigation failures under the default parallel run. The same journeys passed when run with one worker. The repeatable verification command is therefore `npx playwright test --workers=1` until the parallel behavior is investigated further.

---

## Current technical decisions

1. **Deterministic calculations:** The cost engine, not the language model, owns cost calculations.
2. **Sequential optimization:** Each optimization lever is applied to the remaining cost after preceding steps to avoid double-counting.
3. **Explicit sample data:** Users must choose example workloads; examples are not silently applied as real usage.
4. **Evidence-aware recommendations:** Model recommendations expose quality evidence and avoid inventing a qualifying alternative.
5. **Privacy-conscious sharing:** Public report responses exclude lead email and company details.
6. **Atomic persistence:** Report and lead records are created through one PostgreSQL function call so a failure rolls back both writes.
7. **Server-only credentials:** Supabase secret credentials belong only in server-side environment variables and must not be exposed to the browser or committed.
8. **Honest integration states:** An integration is not described as active until it has been configured and tested end-to-end.

## Outstanding work and known limitations

- **Vercel:** The application has not yet been deployed to Vercel. Production environment variables and a reachable production URL remain outstanding.
- **Upstash:** A Redis database was created and credentials were added locally, but a successful live ping and production distributed rate-limit verification have not yet been recorded in this log.
- **AI intake:** Local fallback behavior is tested. A real hosted OpenAI intake call and production daily-budget behavior still require verification.
- **Email:** Resend integration exists, but verified sender-domain setup and real delivery have not been confirmed.
- **Decimal arithmetic:** The cost engine still uses JavaScript `number` arithmetic internally. A full decimal-arithmetic refactor was deferred to a later release to prioritize deployment and submission readiness.
- **DeepSeek identifiers:** Provider model-identifier compatibility remains a separate verification task before enabling live DeepSeek API calls.
- **Customer discovery:** No customer interviews are claimed here. Record only genuine conversations, dates, consent/context, observations, and follow-up actions in `CUSTOMER_CONVERSATIONS.md`.
- **Accessibility and performance:** A final accessibility review and Lighthouse run remain outstanding.
- **Submission readiness:** The final public-repository state, all required root-level files, screenshots, demo video, incognito access, and submission confirmation remain to be checked.

## Next planned work

1. Verify the Upstash REST connection and test distributed rate limiting and the daily AI budget.
2. Configure Vercel without pushing code to GitHub unless explicitly authorized.
3. Deploy and verify the application in a private/incognito browser session.
4. Verify production report persistence, rollback, sharing, rate limiting, and any enabled email/AI integrations.
5. Finish the Credex documentation, genuine customer-discovery records, screenshots, demo, and final submission checklist.

---

**Last updated:** December 21, 2026

**Status:** Core application and local verification complete; Supabase persistence and rollback verified; production deployment and submission work remain.
