# Unit Economics

All figures below are directional planning assumptions for **Meterline's** committed-use API capacity and routing gateway business.

## Value of a Converted Customer

Assume Meterline's target ICP spends **$12,000/month** ($144,000/year) on LLM APIs after right-sizing (down from ~$22k/mo list price).

- **Annual Contract Value (ACV) / Gross Revenue:** `$144,000/year` billed pass-through API capacity.
- **Meterline Gross Margin Assumption:** **12%** net spread on committed capacity + gateway routing (Meterline buys wholesale committed pools at ~30–32% discount and sells to customers at a flat 20% discount).
  - Annual gross profit per customer = `$144,000 × 12% = $17,280/year` (~`$1,440/month`).
- **Expected Retention / Lifetime:** **24 months** (moderate stickiness once routing gateway + procurement are wired in), with 10% annual churn.
  - **Gross-margin LTV** = `$17,280 × 2 years = $34,560`.

## Customer Acquisition Cost (CAC) by GTM Channel

TokenWise uses **$0 paid ad spend** in launch phase, so CAC is primarily engineering build time + founder/AE sales time:

| Channel | Upfront / Monthly Cost | Expected Customers / mo | Blended CAC |
| --- | --- | --- | --- |
| Direct network / founder outreach | ~$400 founder time (4 hrs) | 1.0 | ~$400 |
| `Show HN` + X teardown threads | ~$600 content/eng time | 1.5 | ~$400 |
| Newsletters & Discord communities | ~$300 pitching time | 0.5 | ~$600 |
| Meterline warm outbound (pre-filled links) | ~$500 AE time + $20 infra | 2.0 | ~$260 |
| **TokenWise infra (OpenAI cap + Vercel + Supabase + Resend)** | **~$50–$170/mo** (hard $5/day LLM cap = $150/mo max) | — | **< $35/customer** |

Even counting full Sales/AE closing time (~`$1,200` fully loaded per closed deal), **blended CAC ≈ $1,550–$1,800** → **LTV : CAC ≈ 19:1** and **payback < 1.5 months** of gross profit.

## Required Conversion Rates (Report → Call → Customer)

Assume a monthly steady-state funnel of **1,000 completed TokenWise reports** (~33/day):

- **Reports with >$1,000/mo savings (qualified ICP):** `35%` → `350` qualified reports
- **Report → saved email lead:** `20%` of qualified → `70` high-intent leads/month
- **Lead → call booked:** `12%` → `8.4` calls booked/month
- **Call → paying Meterline customer:** `25%` → **~2.1 new customers/month**

At **2.1 customers/month × $17,280 gross profit/yr**, each month adds **$36,288/year in gross profit** (`$302,400/yr` gross API revenue) against `< $3,800/mo` in total TokenWise + AE acquisition cost. **Break-even requires just 0.25 new customers/month** (i.e., **~1% report → call → customer** combined rate at 1,000 reports/mo—or ~3× lower than the target funnel above).

## What Has to Be True to Drive $1M ARR in 18 Months

Here "ARR" means **annualized net gross-profit ARR** (the strict standard; for pass-through gross API revenue, divide required customers by 8×):

- Target: **`$1,000,000` net gross-profit ARR** ÷ `$17,280` per customer = **`~58` paying customers** in 18 months (~**3.2 customers/month**).
- Reverse-engineering the funnel at steady state (20% lead capture × 12% call rate × 25% close rate = **0.6% qualified report → customer**):
  - Needs **~535 qualified reports/month** (~1,530 total reports/month, or ~51/day).
  - Requires **~5,000 monthly visitors** at a 30% visitor → report rate.
- **Three assumptions that must hold:**
  1. **Trust converts into calls:** Senior engineers must share `/report/[id]` links internally with CFOs/CTOs (≥0.25 viral share factor).
  2. **Avg. deal size stays ≥$12k/mo:** Smaller <$2k/mo indie teams cannot profitably carry AE sales calls—they must remain self-serve.
  3. **Model prices keep shifting quarterly:** Ongoing price drops fuel repeat audits and price-drop alert re-engagement without fresh ad spend.
