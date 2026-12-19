import Link from "next/link";
import { Gauge } from "lucide-react";
import { PRICING_CHECKED_DATE } from "@/lib/pricing";

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-white no-print">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Gauge className="h-4 w-4 text-savings" aria-hidden="true" />
            <span>TokenWise</span>
            <span className="font-normal text-slate-400">·</span>
            <span className="font-medium text-slate-500">Free LLM Cost Optimizer by Meterline</span>
          </div>
          <p className="text-xs text-slate-500 max-w-md leading-relaxed">
            Deterministic cost math based on published API pricing checked {PRICING_CHECKED_DATE}. AI is used only to parse plain-English workload descriptions—never for pricing or recommendations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-slate-600">
          <Link href="/#optimizer" className="hover:text-foreground transition-colors">
            Calculator
          </Link>
          <Link href="/results" className="hover:text-foreground transition-colors">
            Live Results
          </Link>
          <Link href="/#methodology" className="hover:text-foreground transition-colors">
            Lever Ordering
          </Link>
          <Link href="/#faq" className="hover:text-foreground transition-colors">
            FAQ
          </Link>
        </div>
      </div>
    </footer>
  );
}
