import Link from "next/link";
import { Gauge, ArrowUpRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 w-full border-b border-border/80 bg-white/85 backdrop-blur-md no-print">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-emerald-400 shadow-xs">
            <Gauge className="h-4.5 w-4.5" aria-hidden="true" />
          </span>
          <span className="flex items-baseline gap-1.5">
            <span className="text-[15px] font-bold tracking-tight">TokenWise</span>
            <span className="hidden text-xs font-medium text-slate-500 sm:inline">by Meterline</span>
          </span>
        </Link>

        <nav className="flex items-center gap-2 sm:gap-4" aria-label="Primary navigation">
          <Link
            href="/#optimizer"
            className="hidden text-sm font-medium text-slate-600 hover:text-foreground transition-colors sm:inline-flex"
          >
            Calculator
          </Link>
          <Link
            href="/results"
            className="text-sm font-medium text-slate-600 hover:text-foreground transition-colors"
          >
            Results
          </Link>
          <Link
            href="/#methodology"
            className="hidden text-sm font-medium text-slate-600 hover:text-foreground transition-colors md:inline-flex"
          >
            Methodology
          </Link>
          <Badge variant="savings" className="hidden sm:inline-flex">
            6 providers · 21 models
          </Badge>
          <Link
            href="/#optimizer"
            className="inline-flex h-8.5 items-center gap-1 rounded-lg bg-slate-900 px-3 text-xs font-medium text-white hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Audit spend
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </nav>
      </div>
    </header>
  );
}
