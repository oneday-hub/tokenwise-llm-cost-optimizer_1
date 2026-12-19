"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Plus,
  ArrowRight,
  RotateCcw,
  Sparkles,
  SlidersHorizontal,
  AlertTriangle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { IntakePanel } from "@/components/intake-panel";
import { WorkloadLineCard } from "@/components/workload-line-card";
import { calculateOptimizationReport } from "@/lib/cost-engine";
import { WORKLOAD_PRESETS } from "@/lib/presets";
import { workloadFormSchema, WorkloadFormValues } from "@/lib/schemas";
import { clearWorkloadStorage, loadWorkloadFromStorage, saveWorkloadToStorage } from "@/lib/storage";
import { formatCurrency, makeId } from "@/lib/utils";
import { WorkloadLineInput } from "@/types/optimizer";

export function WorkloadForm() {
  const router = useRouter();
  const [hydrated, setHydrated] = React.useState(false);
  const [activeTab, setActiveTab] = React.useState<"ai" | "manual">("ai");
  const [reviewBanner, setReviewBanner] = React.useState<string | null>(null);
  const formSectionRef = React.useRef<HTMLDivElement>(null);

  const {
    control,
    handleSubmit,
    setValue,
    reset,
    formState: { errors },
  } = useForm<WorkloadFormValues>({
    resolver: zodResolver(workloadFormSchema),
    defaultValues: {
      lines: [],
    },
    mode: "onChange",
  });

  const { fields, append, remove, replace } = useFieldArray({
    control,
    name: "lines",
  });

  const rawWatchedLines = useWatch({ control, name: "lines" });
  const watchedLines = React.useMemo(() => rawWatchedLines ?? [], [rawWatchedLines]);

  // Hydrate persisted workload from localStorage on client mount
  React.useEffect(() => {
    const stored = loadWorkloadFromStorage();
    if (stored && stored.length > 0) {
      reset({ lines: stored });
    }
    setHydrated(true);
  }, [reset]);

  // Persist every valid edit to localStorage across page reloads
  React.useEffect(() => {
    if (!hydrated) return;
    const validLines = watchedLines as WorkloadLineInput[];
    if (validLines.length > 0) {
      saveWorkloadToStorage(validLines);
    } else {
      clearWorkloadStorage();
    }
  }, [hydrated, watchedLines]);

  const hasUnreviewedInferred = watchedLines.some(
    (line) => Array.isArray(line?.inferredFields) && line.inferredFields.length > 0
  );

  // Instant deterministic preview (ONLY computed when user didn't just extract unreviewed AI fields)
  const preview = React.useMemo(() => {
    if (!hydrated || hasUnreviewedInferred) return null;
    const parsed = workloadFormSchema.safeParse({ lines: watchedLines });
    if (!parsed.success) return null;
    return calculateOptimizationReport(parsed.data.lines);
  }, [hydrated, watchedLines, hasUnreviewedInferred]);

  const handleAiExtracted = (lines: WorkloadLineInput[], assumptionsNote: string) => {
    replace(lines);
    saveWorkloadToStorage(lines);
    setReviewBanner(assumptionsNote);
    setActiveTab("manual");
    setTimeout(() => {
      formSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 100);
  };

  const handleApplyPreset = (presetId: string) => {
    const preset = WORKLOAD_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const fresh = preset.lines.map((l) => ({ ...l, id: makeId("line"), inferredFields: [] }));
    replace(fresh);
    saveWorkloadToStorage(fresh);
    setReviewBanner(null);
    setActiveTab("manual");
  };

  const handleAddLine = () => {
    append({
      id: makeId("line"),
      name: "",
      provider: undefined,
      modelId: "",
      requestsPerMonth: undefined,
      avgInputTokens: undefined,
      avgOutputTokens: undefined,
      taskType: undefined,
      qualityRequirement: undefined,
      repeatedPrefixShare: 0,
      batchEligibleShare: 0,
      inferredFields: [],
    } as unknown as WorkloadLineInput);
  };

  const onSubmit = (values: WorkloadFormValues) => {
    // Clear inferred tags once user explicitly approves & calculates
    const approvedLines = values.lines.map((l) => ({ ...l, inferredFields: [] }));
    saveWorkloadToStorage(approvedLines);
    router.push("/results");
  };

  return (
    <div id="optimizer" className="scroll-mt-24 space-y-6">
      {/* Quick-load realistic presets */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 mr-1">
            Load preset:
          </span>
          {WORKLOAD_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleApplyPreset(preset.id)}
              className="group inline-flex items-center gap-1.5 rounded-full border border-border bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-2xs hover:border-savings hover:text-foreground transition-colors cursor-pointer"
            >
              <span>{preset.label}</span>
              <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 group-hover:bg-emerald-50 group-hover:text-emerald-700">
                {preset.badge}
              </span>
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => {
            replace([]);
            clearWorkloadStorage();
            setReviewBanner(null);
            setActiveTab("ai");
          }}
          disabled={fields.length === 0}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-foreground cursor-pointer self-start sm:self-auto"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Clear workloads
        </button>
      </div>

      {/* Mode tabs */}
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "ai" | "manual")}>
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="ai">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Plain-English AI intake
          </TabsTrigger>
          <TabsTrigger value="manual">
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            Manual builder ({fields.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="ai">
          <IntakePanel
            onExtracted={handleAiExtracted}
            onFallbackToManual={() => {
              setActiveTab("manual");
              formSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
          />
        </TabsContent>

        <TabsContent value="manual">
          <p className="text-sm text-slate-600">
            Adjust exact models, monthly request volumes, token counts, and caching/batch eligibility. Your entries persist automatically in this browser.
          </p>
        </TabsContent>
      </Tabs>

      {/* Structured Workload Lines Form */}
      <form
        ref={formSectionRef as unknown as React.RefObject<HTMLFormElement>}
        onSubmit={handleSubmit(onSubmit)}
        className="scroll-mt-24 space-y-4"
        noValidate
      >
        {reviewBanner && (
          <div className="flex flex-col gap-2 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
              <div>
                <p className="font-semibold">Review extracted fields before calculating</p>
                <p className="mt-0.5 text-xs text-amber-900">{reviewBanner}</p>
              </div>
            </div>
            <Badge variant="inferred" className="self-start sm:self-center">
              AI values paused for review
            </Badge>
          </div>
        )}

        <div className="flex items-center justify-between pt-2">
          <h2 className="text-base font-semibold text-foreground">
            Your workload lines ({fields.length})
          </h2>
          <Button type="button" variant="outline" size="sm" onClick={handleAddLine}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add workload line
          </Button>
        </div>

        {fields.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-5 py-8 text-center">
            <p className="text-sm font-semibold text-slate-800">No workload lines yet</p>
            <p className="mx-auto mt-1 max-w-lg text-xs leading-relaxed text-slate-600">
              Describe your workload above with plain-English intake, or add a blank workload line to enter your details manually. We never prefill sample usage as if it were yours.
            </p>
            <Button type="button" variant="outline" size="sm" className="mt-4" onClick={handleAddLine}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add your first workload
            </Button>
          </div>
        ) : (
        <div className="space-y-4">
          {fields.map((field, index) => (
            <WorkloadLineCard
              key={field.id}
              index={index}
              control={control}
              setValue={setValue}
              errors={errors}
              canRemove={fields.length > 0}
              onRemove={() => remove(index)}
            />
          ))}
        </div>
        )}

        {errors.lines?.root?.message && (
          <p className="text-sm font-medium text-red-600">{errors.lines.root.message}</p>
        )}

        {/* Sticky action / live teaser bar */}
        <div className="sticky bottom-4 z-30 rounded-xl border border-slate-800/15 bg-slate-900 p-4 text-white shadow-xl sm:px-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            {preview ? (
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-slate-400">
                    Current / mo
                  </div>
                  <div className="font-mono text-lg font-semibold tabular-nums">
                    {formatCurrency(preview.currentMonthlyCost)}
                  </div>
                </div>
                <div className="text-slate-600 hidden sm:block">→</div>
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-emerald-300">
                    Optimised / mo (list)
                  </div>
                  <div className="font-mono text-lg font-bold text-emerald-400 tabular-nums">
                    {formatCurrency(preview.optimizedListMonthlyCost)}
                  </div>
                </div>
                <div className="hidden md:block">
                  <div className="text-[11px] uppercase tracking-wider text-slate-400">
                    Est. annual savings
                  </div>
                  <div className="font-mono text-lg font-semibold text-white tabular-nums">
                    {formatCurrency(preview.annualListSavings)}
                    {preview.savingsPercentList >= 1 && (
                      <span className="ml-1.5 text-xs font-medium text-emerald-400">
                        (-{preview.savingsPercentList}%)
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-0.5">
                <p className="text-sm font-semibold text-white">
                  {hasUnreviewedInferred
                    ? "Ready when you are — confirm extracted fields to calculate"
                    : "Enter valid workload numbers to unlock your savings breakdown"}
                </p>
                <p className="text-xs text-slate-400">
                  Deterministic math · No login required · Email asked only after you see results
                </p>
              </div>
            )}

            <Button
              type="submit"
              variant="savings"
              size="lg"
              className="w-full sm:w-auto shrink-0 font-semibold"
            >
              {hasUnreviewedInferred ? "Approve & calculate savings" : "See full cost breakdown"}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
