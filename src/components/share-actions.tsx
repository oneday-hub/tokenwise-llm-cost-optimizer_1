"use client";

import * as React from "react";
import { Copy, Check, Printer, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OptimizationReport } from "@/types/optimizer";
import { formatCurrency } from "@/lib/utils";

interface ShareActionsProps {
  shareUrl?: string;
  report: OptimizationReport;
}

export function ShareActions({ shareUrl, report }: ShareActionsProps) {
  const [copiedLink, setCopiedLink] = React.useState(false);
  const [copiedSummary, setCopiedSummary] = React.useState(false);

  const resolvedUrl =
    shareUrl || (typeof window !== "undefined" ? window.location.href : "https://tokenwise.app");

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(resolvedUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleCopySummary = async () => {
    const summary = [
      `TokenWise LLM Cost Audit`,
      `Current spend: ${formatCurrency(report.currentMonthlyCost)}/mo`,
      `Optimised spend (list price): ${formatCurrency(report.optimizedListMonthlyCost)}/mo`,
      `Annual savings: ${formatCurrency(report.annualListSavings)}/yr (${report.savingsPercentList}%)`,
      `Top lever savings: Downgrade ${formatCurrency(report.leverTotals.downgrade)}, Routing ${formatCurrency(report.leverTotals.routing)}, Caching ${formatCurrency(report.leverTotals.caching)}, Batch ${formatCurrency(report.leverTotals.batch)}`,
      shareUrl ? `Report: ${shareUrl}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    try {
      await navigator.clipboard.writeText(summary);
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2000);
    } catch {
      // ignore
    }
  };

  const tweetText = encodeURIComponent(
    `We ran our LLM workload through TokenWise and found ${formatCurrency(report.annualListSavings)}/yr in savings (${report.savingsPercentList}% off) without cutting quality.`
  );
  const tweetHref = `https://twitter.com/intent/tweet?text=${tweetText}${shareUrl ? `&url=${encodeURIComponent(shareUrl)}` : ""}`;

  return (
    <div className="flex flex-wrap items-center gap-2 no-print">
      {shareUrl && (
        <Button type="button" variant="outline" size="sm" onClick={handleCopyLink}>
          {copiedLink ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
              Copied URL
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              Copy link
            </>
          )}
        </Button>
      )}
      <Button type="button" variant="outline" size="sm" onClick={handleCopySummary}>
        {copiedSummary ? (
          <>
            <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
            Copied summary
          </>
        ) : (
          <>
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            Copy summary
          </>
        )}
      </Button>
      <Button asChild variant="outline" size="sm">
        <a href={tweetHref} target="_blank" rel="noreferrer">
          <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
          Share on X
        </a>
      </Button>
      <Button type="button" variant="ghost" size="sm" onClick={() => window.print()}>
        <Printer className="h-3.5 w-3.5" aria-hidden="true" />
        Print
      </Button>
    </div>
  );
}
