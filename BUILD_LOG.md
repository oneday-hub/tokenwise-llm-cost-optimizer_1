# TokenWise — Build Log

**Project:** TokenWise – LLM Cost Optimizer

**Development period:** December 19–24, 2026 (planned six-day execution window)

**Current log updated:** December 21, 2026

**Status:** Core application implemented; local verification and Supabase integration completed; production deployment pending.

> **Evidence policy:** This document records completed implementation and tests separately from planned work. Working hours are recorded only where known. Customer conversations, deployments, external API integrations and production results are never claimed without verification.

---

## Day 1 — December 19, 2026

**Hours worked:** 3 (as recorded in the initial project log)

### Shipped

- Scaffolded the TokenWise application using Next.js App Router, React, TypeScript and Tailwind CSS.
- Established the main application architecture and reusable frontend components.
- Developed a deterministic cost estimation engine with sequential optimization rather than adding savings percentages together.
- Created a model pricing catalogue covering OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek and Groq.
- Implemented workload validation using Zod.
- Added plain-English workload intake using the OpenAI API, with structured output validation.
- Implemented the server-side AI spending-limit architecture, including a $5 daily budget.
- Developed report generation, public report sharing and privacy-conscious report presentation.
- Added reporting visualizations and optimization breakdowns.
- Established initial unit tests, Playwright tests and GitHub Actions CI.
- Created initial technical, pricing and product documentation.

### Technical decisions and learnings

- Model pricing needs explicit provider-specific treatment rather than assuming all providers use the same billing rules.
- Cost optimizations must be calculated sequentially to avoid double-counting savings.
- AI-generated workload details require validation and user review before being used for calculations.
- TypeScript input and output types need to reflect Zod transformations correctly.

### Challenges

- External integrations required additional configuration before they could be tested in a hosted environment.
- Example workloads needed to remain explicitly illustrative rather than being silently applied to new users.

---

## Day 2 — December 20, 2026

**Hours worked:** Not recorded.

### Shipped

Continued development and functional hardening of the existing application.

Completed the following improvements:

- Removed automatic application of sample workloads for first-time users.
- Improved workload form validation and empty-state handling.
- Refined model pricing and model recommendation logic.
- Improved model quality evidence and recommendation explanations.
- Implemented the daily AI spending guard.
- Improved mobile navigation behavior and accessibility.
- Removed misleading booking and price-monitoring claims.
- Clarified that registering interest in future price updates does not mean automated price monitoring is active.

### Engineering learnings

- A cost calculator must communicate uncertainty and low-savings outcomes honestly.
- Recommendations should not imply guaranteed model quality.
- Notifications and external integrations should not be presented as operational before the corresponding backend functionality exists.

### Remaining work

- Verify production credentials and hosted integrations.
- Complete the remaining report-storage and sharing reliability improvements.

---

## Day 3 — December 21, 2026

**Hours worked:** Not recorded.

### Shipped: report storage and database reliability

Addressed production report-storage issues.

Implemented:

- Production-safe storage behavior requiring Supabase rather than silently falling back to local JSON storage.
- Explicit handling of unavailable storage services.
- Correct distinction between a missing report and a database failure.
- Server-side report retrieval with private lead information excluded from public responses.
- Public report error recovery.
- Dynamic social-preview hostname generation based on the application URL.

### Atomic report and lead persistence

Implemented the PostgreSQL function:

`public.save_report_and_lead`

The function creates a report and its associated lead within one database transaction.

Security controls include:

- Row Level Security enabled on both tables.
- Anonymous and authenticated direct access denied.
- Explicit database privileges for the server-side service role.
- Restricted execution privileges on the atomic database function.
- Public report responses that do not expose lead email or company information.

**Verification completed:**

- Applied the database schema to Supabase.
- Configured local Supabase credentials through `.env.local`.
- Confirmed that Git ignores `.env.local`.
- Successfully tested real report and lead persistence.
- Tested a deliberately invalid lead insertion.
- Verified that both report and lead row counts were zero after the failed transaction.

This confirms atomic rollback in the configured Supabase database.

### Dependency security improvements

Reviewed and updated vulnerable dependencies without moving the application to a new Next.js major version.

Verified dependency versions:

| Package | Version |
|---|---:|
| Next.js | 15.5.31 |
| PostCSS | 8.5.35 |
| OpenAI SDK | 6.49.0 |
| Zod | 4.6.7 |
| Vitest | 4.1.12 |

Added a root-level npm PostCSS override to ensure that Next.js, Tailwind and Vite resolve the patched version.

Updated the Vitest JSX transformation configuration for compatibility with Vite 7 and Vitest 4.

**Security verification:** The full `npm audit` completed with zero reported vulnerabilities on December 21, 2026.

### Local verification results

| Verification | Result |
|---|---|
| TypeScript | Passed |
| Unit tests | 88/88 passed |
| E2E browser tests | 8/8 passed sequentially |
| ESLint | 0 errors, 5 warnings |
| Next.js production build | Passed |
| Full npm audit | 0 vulnerabilities |

The eight browser tests passed using:

`npx playwright test --workers=1`

Parallel execution previously produced intermittent navigation failures. Sequential execution passed all eight tests.

One existing lint warning concerns an unused variable in `src/lib/rate-limit.ts`. The remaining warnings are non-blocking and still require review.

### Integrations configured but not fully verified

- Supabase database: configured and tested locally.
- Upstash Redis: database created and credentials added locally; connection and distributed rate-limit behavior still need verification.
- OpenAI: SDK upgraded and fallback behavior tested; a live production API call still needs verification.
- Resend: transactional email integration exists; real delivery and domain verification remain pending.

---

## Day 4 — Planned work

**Date:** December 22, 2026

**Hours worked:** Pending.

### Planned

- Verify Upstash Redis connectivity.
- Verify distributed rate limiting.
- Verify the global $5 daily AI spending guard using the hosted Redis backend.
- Configure and test transactional email with Resend if time permits.
- Review remaining lint warnings.
- Review the dependency and environment configuration.

Nothing in this section should be recorded as shipped until the corresponding tests have passed.

---

## Day 5 — Planned work

**Date:** December 23, 2026

**Hours worked:** Pending.

### Planned

- Connect the local project to Vercel using the CLI.
- Configure production environment variables.
- Deploy TokenWise.
- Test report persistence against the hosted database.
- Verify public sharing and social-preview URLs.
- Test the deployed application in a private/incognito browser session.
- Check application behavior with optional integrations unavailable.

Deployment success must be recorded only after a real deployment and verification.

---

## Day 6 — Planned work

**Date:** December 24, 2026

**Hours worked:** Pending.

### Planned

- Complete the required engineering and product documentation.
- Complete README and deployment instructions.
- Finalize pricing source references and model quality documentation.
- Conduct and document genuine customer conversations.
- Capture application screenshots.
- Prepare the demo video.
- Perform accessibility and responsive-layout checks.
- Verify the public repository and deployed URL.
- Complete the Credex Round 1 submission checklist.

---

## Remaining risks and limitations

1. Decimal arithmetic improvements have been deferred. The current cost engine still uses JavaScript number arithmetic internally.
2. DeepSeek provider model identifier compatibility requires a separate verification before enabling any live provider integration.
3. Upstash connectivity and distributed rate limiting are not yet verified.
4. Resend email delivery has not been verified using a real production domain.
5. The application has not yet been deployed to Vercel.
6. Production behavior must be checked using the actual hosted environment.
7. Customer interviews have not yet been completed or documented.
8. The full submission documentation set and final public repository status still need auditing.

## Engineering principles maintained

- Preserve existing working functionality when fixing defects.
- Make financial calculations deterministic and explain assumptions.
- Avoid misleading savings, pricing and notification claims.
- Keep secrets out of frontend code and public repositories.
- Validate external data before using it in financial calculations.
- Use tests to verify changes rather than relying on appearance alone.
- Record only work that has actually been completed.

---

**Last updated:** December 21, 2026

**Current milestone:** Core implementation, security dependency remediation, local verification and Supabase persistence/rollback verification completed. Production deployment and submission preparation remain in progress.