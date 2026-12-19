# Product Metrics

TokenWise is a free lead-generation tool most engineering teams run a **few times a year** (before a budget review, new launch, or major model price drop). Daily Active Users (DAU) is the wrong metric—a great audit solves the problem in one session and gets shared internally.

## North Star Metric

**Qualified Shareable Reports Created per Week** — specifically, unique saved reports where calculated monthly list-price savings exceed **$1,000/month** *and* the user verified their work email.

*Why:* This single metric balances **product usefulness** (the user actually found real, trustworthy savings worth saving and sharing) with **business intent** (the workload is large enough to be a viable Meterline committed-capacity customer).

## 3 Input Metrics That Drive It

1. **Visitor → Completed Calculation Rate (Target: ≥30%):** Measures whether landing copy, presets, and plain-English AI intake remove enough friction for cold visitors from HN/X to finish an audit.
2. **AI Intake Success + Approval Rate (Target: ≥85% valid JSON, ≥70% approved without abandoning):** Tracks whether `POST /api/intake` extracts useful editable workloads without confusing users or forcing dropouts.
3. **Report Share / Secondary Viewer Ratio (Target: ≥0.25 unique viewers per saved report):** Measures whether `/report/[id]` and its dynamic OG card actually travel from an engineer into a CTO/CFO Slack thread.

## What I'd Instrument First

Start with a lightweight, privacy-respecting event stream (PostHog or Supabase `events` table — no third-party ad pixels):

1. `optimizer_preset_loaded` (`preset_id`)
2. `intake_attempted` / `intake_succeeded` / `intake_fallback_triggered` (`error_code`, `latency_ms`, `inferred_count`)
3. `results_viewed` (`line_count`, `savings_band`, `current_cost_bucket`)
4. `meterline_toggle_enabled`
5. `report_saved` (`savings_band`, `intent`, `spend_band`)
6. `public_report_viewed` (`report_id`, `referrer_domain`, `is_unique_viewer`)

Notice we track `savings_band` and `error_code` without logging raw user prompt text or email addresses into analytics.

## What Number Would Make Me Change Direction

- **If `results_viewed → report_saved` stays under 5% across 200+ high-savings audits:** Users either don't trust the savings math or don't see enough value in saving a link. Action: add CSV console import / side-by-side live prompt spot-check to prove quality before asking for email.
- **If `intake_fallback_triggered` exceeds 15% of attempts:** The AI parser is hurting first impressions more than helping. Action: tighten the prompt/schema or make structured presets the primary hero entry.
- **If `public_report_viewed` secondary views stay near 0:** The share loop isn't pulling colleagues in. Action: simplify the report headline into an executive one-pager PDF/Slack snapshot tailored for CFOs.
