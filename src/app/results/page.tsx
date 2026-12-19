"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, ClipboardList } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ReportView } from "@/components/report-view";
import { calculateOptimizationReport } from "@/lib/cost-engine";
import { loadWorkloadFromStorage } from "@/lib/storage";
import { WorkloadLineInput } from "@/types/optimizer";

export default function ResultsPage() {
  const [lines, setLines] = React.useState<WorkloadLineInput[] | null>(null);

  React.useEffect(() => {
    const stored = loadWorkloadFromStorage();
    setLines(stored && stored.length > 0 ? stored : []);
  }, []);

  const report = React.useMemo(() => {
    if (!lines || lines.length === 0) return null;
    return calculateOptimizationReport(lines);
  }, [lines]);

  if (lines === null) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6" aria-label="Loading results">
        <div className="animate-pulse space-y-6">
          <div className="h-8 w-64 rounded-lg bg-slate-200" />
          <div className="h-56 rounded-2xl bg-slate-200" />
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="h-72 rounded-xl bg-slate-200" />
            <div className="h-72 rounded-xl bg-slate-200" />
          </div>
        </div>
      </div>
    );
  }

  if (lines.length === 0 || !report) {
    return (
      <main className="mx-auto flex min-h-[60vh] max-w-3xl flex-col items-center justify-center px-4 py-16 text-center sm:px-6">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-700">
          <ClipboardList className="h-7 w-7" aria-hidden="true" />
        </div>
        <h1 className="mt-5 text-2xl font-bold tracking-tight text-foreground">
          Add a workload before viewing results
        </h1>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-600">
          TokenWise has no saved workload to analyze in this browser. Enter your own workload or choose a clearly labelled sample from the optimizer to see how the report works.
        </p>
        <Button asChild className="mt-6">
          <Link href="/#optimizer">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Go to workload input
          </Link>
        </Button>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
      <ReportView report={report} lines={lines} />

      <div className="mt-10 flex justify-center no-print">
        <Button asChild variant="outline">
          <Link href="/#optimizer">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Modify workload inputs
          </Link>
        </Button>
      </div>
    </main>
  );
}
