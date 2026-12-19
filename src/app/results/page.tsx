"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ReportView } from "@/components/report-view";
import { calculateOptimizationReport } from "@/lib/cost-engine";
import { DEFAULT_WORKLOAD_LINES } from "@/lib/presets";
import { loadWorkloadFromStorage } from "@/lib/storage";
import { WorkloadLineInput } from "@/types/optimizer";

export default function ResultsPage() {
  const [lines, setLines] = React.useState<WorkloadLineInput[] | null>(null);

  React.useEffect(() => {
    const stored = loadWorkloadFromStorage();
    setLines(stored && stored.length > 0 ? stored : DEFAULT_WORKLOAD_LINES);
  }, []);

  const report = React.useMemo(() => {
    if (!lines) return null;
    return calculateOptimizationReport(lines);
  }, [lines]);

  if (!lines || !report) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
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

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
      <ReportView report={report} lines={lines} />

      <div className="mt-10 flex justify-center no-print">
        <Button asChild variant="outline">
          <Link href="/#optimizer">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Modify workload inputs
          </Link>
        </Button>
      </div>
    </div>
  );
}
