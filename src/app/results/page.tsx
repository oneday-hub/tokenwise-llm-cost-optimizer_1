"use client";
import * as React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ReportView } from "@/components/report-view";
import { calculateOptimizationReport } from "@/lib/cost-engine";
import {
  loadWorkloadFromStorage,
  WORKLOAD_STORAGE_CHANGE_EVENT,
  WORKLOAD_STORAGE_KEY,
} from "@/lib/storage";
import type { WorkloadLineInput } from "@/types/optimizer";
export default function ResultsPage() {
  const [lines, setLines] = React.useState<WorkloadLineInput[] | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  React.useEffect(() => {
    const loadWorkload = () => {
      const stored = loadWorkloadFromStorage();
      setLines(stored && stored.length > 0 ? stored : null);
      setIsLoading(false);
    };
    const handleStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === WORKLOAD_STORAGE_KEY) loadWorkload();
    };
    loadWorkload();
    window.addEventListener("storage", handleStorage);
    window.addEventListener(WORKLOAD_STORAGE_CHANGE_EVENT, loadWorkload);
    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener(WORKLOAD_STORAGE_CHANGE_EVENT, loadWorkload);
    };
  }, []);
  const report = React.useMemo(() => {
    if (!lines || lines.length === 0) return null;
    return calculateOptimizationReport(lines);
  }, [lines]);
  if (isLoading) {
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
  if (!lines || !report) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
        <h1 className="text-2xl font-bold text-slate-900">No workload to analyse yet.</h1>
        <p className="mt-3 text-slate-600">
          Add your workload details or select an example preset before viewing a cost breakdown.
        </p>
        <Button asChild variant="outline" className="mt-6">
          <Link href="/#optimizer">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to workload builder
          </Link>
        </Button>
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
