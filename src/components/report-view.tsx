"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  TrendingDown,
  Zap,
  ShieldCheck,
  ExternalLink,
  Layers,
  Info,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { SavingsChart } from "@/components/savings-chart";
import { ModelComparisonTable } from "@/components/model-comparison-table";
import { ShareActions } from "@/components/share-actions";
import { LeadCaptureCard } from "@/components/lead-capture-card";
import { OptimizationReport, WorkloadLineInput } from "@/types/optimizer";
import { TASK_TYPE_META, QUALITY_REQ_META } from "@/lib/pricing";
import { formatCurrency, formatNumber } from "@/lib/utils";
import { getMeterlineBookingUrl } from "@/lib/booking-url";

interface ReportViewProps {
  report: OptimizationReport;
  title?: string;
  /** Provided when viewing /results so the post-results lead form can save a public report */
  lines?: WorkloadLineInput[];
  /** Provided when viewing a public /report/[id] page */
  shareUrl?: string;
  isPublicReport?: boolean;
  createdAt?: string;
}

export function ReportView({
  report,
  title,
  lines,
  shareUrl,
  isPublicReport = false,
  createdAt,
}: ReportViewProps) {
  const [includeMeterline, setIncludeMeterline] = React.useState(false);
  const bookingUrl = getMeterlineBookingUrl();

  const displayedOptimized = includeMeterline
    ? report.optimizedWithMeterlineMonthlyCost
    : report.optimizedListMonthlyCost;
  const displayedMonthlySavings = includeMeterline
    ? report.monthlyTotalSavingsWithMeterline
    : report.monthlyListSavings;
  const displayedAnnualSavings = includeMeterline
    ? report.annualTotalSavingsWithMeterline
    : report.annualListSavings;
  const displayedPct = includeMeterline
    ? report.savingsPercentWithMeterline
    : report.savingsPercentList;
  const displayedCostIncrease = Math.max(0, displayedOptimized - report.currentMonthlyCost);

  const hasQualityFloorMismatch = report.lines.some((line) => line.currentModelMeetsRequirement === false);
  const hasUnverifiedQuality = report.lines.some(
    (line) =>
      line.qualityStatus === "quality-unverified" ||
      line.currentModelMeetsRequirement === null
  );
  const hasUnrecordedQualityAssessment = report.lines.some(
    (line) => line.currentModelMeetsRequirement === undefined
  );
  const isMinimal =
    report.savingsBand === "minimal" &&
    displayedCostIncrease <= 0.01 &&
    !hasQualityFloorMismatch &&
    !hasUnverifiedQuality &&
    !hasUnrecordedQualityAssessment;
  const isHigh = report.savingsBand === "high";

  return (
    <div className="space-y-8">
      {/* Top action row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            {!isPublicReport ? (
              <Link
                href="/#optimizer"
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-foreground no-print"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Edit workload
              </Link>
            ) : (
              <Badge variant="savings">
                <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                Public shareable report · PII stripped
              </Badge>
            )}
            {createdAt && (
              <span className="text-xs text-slate-500">
                Generated {new Date(createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
              </span>
            )}
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {title || "Your LLM Cost Breakdown"}
          </h1>
          <p className="text-sm text-slate-600">
            {formatNumber(report.totalRequestsPerMonth, true)} requests/mo ·{" "}
            {formatNumber(report.totalMonthlyTokens, true)} total tokens/mo across{" "}
            {report.lines.length} workload {report.lines.length === 1 ? "line" : "lines"}
          </p>
        </div>

        <ShareActions shareUrl={shareUrl} report={report} />
      </div>

      {/* Screenshot-worthy Headline KPI Banner */}
      <div className="rounded-2xl border border-slate-800/10 bg-slate-900 p-6 text-white shadow-xl sm:p-8">
        <div className="flex flex-col gap-4 border-b border-slate-800 pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            {displayedCostIncrease > 0.01 ? (
              <Badge className="bg-rose-500/20 text-rose-200 border-rose-400/30">
                Quality floor adds {formatCurrency(displayedCostIncrease)}/mo
              </Badge>
            ) : hasQualityFloorMismatch ? (
              <Badge className="bg-amber-500/20 text-amber-200 border-amber-400/30">
                Review task quality requirements
              </Badge>
            ) : hasUnverifiedQuality ? (
              <Badge className="bg-amber-500/20 text-amber-200 border-amber-400/30">
                Task quality evidence unverified
              </Badge>
            ) : hasUnrecordedQualityAssessment ? (
              <Badge className="bg-slate-500/20 text-slate-200 border-slate-400/30">
                Quality assessment not recorded
              </Badge>
            ) : isMinimal ? (
              <Badge className="bg-indigo-500/20 text-indigo-200 border-indigo-400/30">
                Honest verdict · Already efficient
              </Badge>
            ) : (
              <Badge className="bg-emerald-500/20 text-emerald-300 border-emerald-400/30">
                <TrendingDown className="h-3 w-3" aria-hidden="true" />
                {displayedPct}% potential cost reduction
              </Badge>
            )}
            <p className="mt-2 text-sm text-slate-300 max-w-xl">
              {hasQualityFloorMismatch
                ? "At least one current model has a recorded task-quality placement below its selected floor. Review the line recommendations; tier placement is an estimate and does not establish equivalent quality."
                : hasUnverifiedQuality
                  ? "At least one current model lacks verified task-quality evidence. TokenWise does not assume that it fails the quality requirement or automatically switch it. Other supported cost optimizations are estimated separately."
                  : hasUnrecordedQualityAssessment
                    ? "This report was generated before task-quality assessment was recorded. TokenWise cannot reconstruct the original quality decision from this saved snapshot."
                    : isMinimal
                ? "Good news: your current setup is already well-optimized. We don't invent savings—most teams lose money on frontier-for-everything defaults, and you aren't."
                : "Calculated deterministically with strict waterfall ordering so no dollar is ever double-counted."}
            </p>
          </div>

          <div className="flex items-center gap-3 rounded-xl bg-slate-800/80 border border-slate-700 px-3.5 py-2.5 self-start sm:self-center no-print">
            <Switch
              id="meterline-toggle"
              checked={includeMeterline}
              onCheckedChange={setIncludeMeterline}
            />
            <Label htmlFor="meterline-toggle" className="text-xs font-medium text-slate-200 cursor-pointer">
              Include Meterline (-20% committed)
            </Label>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-3">
          <div>
            <div className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Current monthly spend
            </div>
            <div className="mt-1.5 font-mono text-3xl font-bold tracking-tight tabular-nums sm:text-4xl">
              {formatCurrency(report.currentMonthlyCost)}
            </div>
            <div className="mt-1 text-xs text-slate-400 font-mono tabular-nums">
              {formatCurrency(report.currentMonthlyCost * 12)}/year at list prices
            </div>
          </div>

          <div>
            <div className={`text-xs font-medium uppercase tracking-wider ${displayedCostIncrease > 0.01 ? "text-rose-300" : "text-emerald-300"}`}>
              {displayedCostIncrease > 0.01
                ? "Quality-compliant cost estimate"
                : includeMeterline
                  ? "Optimised + Meterline / mo"
                  : "Optimised monthly spend"}
            </div>
            <div className={`mt-1.5 font-mono text-3xl font-bold tracking-tight tabular-nums sm:text-4xl ${displayedCostIncrease > 0.01 ? "text-rose-300" : "text-emerald-400"}`}>
              {formatCurrency(displayedOptimized)}
            </div>
            <div className="mt-1 text-xs text-slate-400 font-mono tabular-nums">
              {includeMeterline
                ? `Includes ${formatCurrency(report.meterlineDiscountMonthly)}/mo committed discount`
                : `List-price self-serve only`}
            </div>
          </div>

          <div className={`rounded-xl border p-4 sm:p-5 ${displayedCostIncrease > 0.01 ? "bg-rose-500/15 border-rose-400/25" : "bg-emerald-500/15 border-emerald-400/25"}`}>
            <div className={`text-xs font-semibold uppercase tracking-wider ${displayedCostIncrease > 0.01 ? "text-rose-200" : "text-emerald-300"}`}>
              {displayedCostIncrease > 0.01 ? "Annual quality upgrade cost" : "Annual savings"}
            </div>
            <div className="mt-1 font-mono text-3xl font-extrabold tracking-tight text-white tabular-nums sm:text-4xl">
              {formatCurrency(displayedCostIncrease > 0.01 ? displayedCostIncrease * 12 : displayedAnnualSavings)}
            </div>
            <div className={`mt-1 text-xs font-mono tabular-nums ${displayedCostIncrease > 0.01 ? "text-rose-200" : "text-emerald-200"}`}>
              {displayedCostIncrease > 0.01
                ? `${formatCurrency(displayedCostIncrease)} added / month`
                : `${formatCurrency(displayedMonthlySavings)} saved / month`}
            </div>
          </div>
        </div>
      </div>

      {/* Prominent High-Savings Meterline Banner (> $1,000/mo) */}
      {isHigh && (
        <div className="rounded-xl border-2 border-emerald-500/40 bg-gradient-to-r from-emerald-50 via-white to-indigo-50 p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1.5 max-w-2xl">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-emerald-600 text-white">
                  <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                  High-savings workload · Qualifies for Meterline
                </span>
              </div>
              <h2 className="text-lg font-bold text-foreground">
                Add another {formatCurrency(report.meterlineDiscountMonthly * 12)}/year on top with committed capacity
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Because you have over $1,000/mo in self-serve savings, Meterline&apos;s flat{" "}
                <strong>20% committed-use API discount</strong> and automatic routing gateway can drop your final bill from{" "}
                <span className="font-mono font-semibold text-foreground">
                  {formatCurrency(report.optimizedListMonthlyCost)}/mo
                </span>{" "}
                to{" "}
                <span className="font-mono font-semibold text-emerald-700">
                  {formatCurrency(report.optimizedWithMeterlineMonthlyCost)}/mo
                </span>
                .
              </p>
            </div>
            <div className="flex flex-col gap-2 shrink-0 no-print">
              {!isPublicReport ? (
                <Button asChild variant="savings" size="lg">
                  <a href="#save-report">
                    Save &amp; talk to Meterline
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </a>
                </Button>
              ) : bookingUrl ? (
                <Button asChild variant="savings" size="lg">
                  <a
                    href={bookingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Book a cost review
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </a>
                </Button>
              ) : null}
            </div>
          </div>
        </div>
      )}

      {/* Honest Minimal-Savings Banner (< $50/mo) */}
      {isMinimal && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-indigo-950">
                Your stack is already efficient ({formatCurrency(report.monthlyListSavings)}/mo remaining gap)
              </h2>
              <p className="text-sm text-indigo-900/90 leading-relaxed">
                We won&apos;t manufacture bogus savings just to book a call. Keep your current setup, or register interest in future provider-price updates. Automated price monitoring and notifications are not active yet.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Lever Contribution Charts */}
      <SavingsChart report={report} includeMeterline={includeMeterline} />

      {/* Transparent Waterfall Ordering */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-slate-600" aria-hidden="true" />
            <CardTitle className="text-base">
              How we prevent double-counting (waterfall order)
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <ol className="grid grid-cols-1 gap-2.5 text-xs text-slate-600 sm:grid-cols-2 lg:grid-cols-5">
            {report.leverOrderExplanation.map((step, idx) => (
              <li
                key={idx}
                className="rounded-lg border border-border/80 bg-slate-50/70 p-3 leading-relaxed"
              >
                {step}
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>

      {/* Per-line Breakdown Cards */}
      <div className="space-y-5">
        <h2 className="text-xl font-bold tracking-tight text-foreground">
          Line-by-line optimization plan
        </h2>

        {report.lines.map((line) => {
          const optimizedLineCost = includeMeterline
            ? line.optimizedWithMeterlineMonthlyCost
            : line.optimizedListMonthlyCost;
          const lineCostIncrease = Math.max(0, optimizedLineCost - line.currentMonthlyCost);
          return (
          <Card key={line.lineId} className="overflow-hidden">
            <div className="border-b border-border bg-slate-50/70 p-4 sm:px-6 sm:py-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold text-foreground">{line.lineName}</h3>
                    <Badge variant="outline" className="text-[11px]">
                      {TASK_TYPE_META[line.taskType].shortLabel}
                    </Badge>
                    <Badge variant="secondary" className="text-[11px]">
                      {QUALITY_REQ_META[line.qualityRequirement].label}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-500 font-mono">
                    {formatNumber(line.requestsPerMonth)} req/mo · {formatNumber(line.avgInputTokens)} in /{" "}
                    {formatNumber(line.avgOutputTokens)} out tok · {Math.round(line.repeatedPrefixShare)}% prefix ·{" "}
                    {Math.round(line.batchEligibleShare)}% batch
                  </p>
                </div>

                <div className="flex items-center gap-4 text-right font-mono tabular-nums">
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-slate-500">
                      Current
                    </div>
                    <div className={`text-sm font-semibold text-slate-600 ${optimizedLineCost < line.currentMonthlyCost - 0.01 ? "line-through decoration-slate-300" : ""}`}>
                      {formatCurrency(line.currentMonthlyCost)}/mo
                    </div>
                  </div>
                  <div>
                    <div className={`text-[10px] uppercase tracking-wider ${lineCostIncrease > 0.01 ? "text-rose-700" : "text-emerald-700"}`}>
                      {lineCostIncrease > 0.01 ? "Quality-compliant estimate" : "Optimised"}
                    </div>
                    <div className={`text-base font-bold ${lineCostIncrease > 0.01 ? "text-rose-700" : "text-emerald-700"}`}>
                      {formatCurrency(optimizedLineCost)}
                      /mo
                    </div>
                  </div>
                </div>
              </div>

              <p className="mt-3 rounded-lg bg-white border border-border/80 px-3.5 py-2.5 text-sm text-slate-700 leading-relaxed">
                <strong className="font-semibold text-foreground">Recommendation:</strong>{" "}
                {line.oneSentenceReason}
              </p>
            </div>

            <CardContent className="space-y-5 p-4 sm:p-6">
              {/* Step-by-step lever waterfall table */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
                {line.waterfall.map((step) => (
                  <div
                    key={step.key}
                    className={`rounded-lg border p-3 ${
                      (step.monthlyCostIncrease ?? 0) > 0.01
                        ? "border-amber-200 bg-amber-50/60"
                        : step.applied
                        ? step.key === "committed"
                          ? "border-slate-300 bg-slate-50"
                          : "border-emerald-200 bg-emerald-50/40"
                        : "border-border/70 bg-slate-50/40 opacity-75"
                    }`}
                  >
                    <div className="text-[11px] font-semibold text-slate-700">{step.label}</div>
                    <div
                      className={`mt-1 font-mono text-base font-bold tabular-nums ${
                        (step.monthlyCostIncrease ?? 0) > 0.01
                          ? "text-amber-800"
                          : step.applied
                            ? "text-emerald-700"
                            : "text-slate-400"
                      }`}
                    >
                      {(step.monthlyCostIncrease ?? 0) > 0.01
                        ? `+${formatCurrency(step.monthlyCostIncrease ?? 0)}`
                        : step.applied && step.monthlySavings > 0.01
                          ? `-${formatCurrency(step.monthlySavings)}`
                          : "$0"}
                    </div>
                    <p className="mt-1 text-[11px] text-slate-600 leading-snug">
                      {step.applied ? step.description : step.skippedReason}
                    </p>
                    {step.assumptions && (
                      <p className="mt-1.5 flex items-start gap-1 text-[10px] text-slate-500 leading-snug">
                        <Info className="h-3 w-3 shrink-0 mt-0.5 text-slate-400" aria-hidden="true" />
                        <span>{step.assumptions}</span>
                      </p>
                    )}
                  </div>
                ))}
              </div>

              {/* Top 3 model options comparison */}
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Top 3 eligible models for this line meeting the modeled quality floor (base list pricing)
                </h4>
                <ModelComparisonTable options={line.topThreeOptions} />
              </div>
            </CardContent>
          </Card>
          );
        })}
      </div>

      {/* Post-results Lead Capture (only shown on live /results, not public /report/[id]) */}
      {!isPublicReport && lines && lines.length > 0 && (
        <LeadCaptureCard lines={lines} report={report} mode={report.savingsBand} />
      )}

      {/* CTA at bottom of public shareable reports to drive the viral growth loop */}
      {isPublicReport && (
        <Card className="border-slate-900/15 bg-slate-900 text-white">
          <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-bold">Audit your own LLM API bill in 60 seconds</h2>
              <p className="mt-1 text-sm text-slate-300">
                Free, no login required. Compare 21 models across 6 providers with transparent, deterministic math.
              </p>
            </div>
            <Button asChild variant="savings" size="lg" className="shrink-0">
              <Link href="/">
                Run my own audit
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
