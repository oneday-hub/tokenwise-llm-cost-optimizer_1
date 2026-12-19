"use client";

import * as React from "react";
import { Control, Controller, FieldErrors, UseFormSetValue, useWatch } from "react-hook-form";
import { Trash2, Info, Sparkles } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ALL_PROVIDER_IDS,
  getModelById,
  getModelsByProvider,
  formatPricePerMillion,
  PROVIDER_META,
  QUALITY_REQ_META,
  TASK_TYPE_META,
} from "@/lib/pricing";
import { providerIdSchema, workloadLineSchema, WorkloadFormInput } from "@/lib/schemas";
import { computeBaseMonthlyCost } from "@/lib/cost-engine";
import { formatCurrency } from "@/lib/utils";
import { InferredFieldName, ProviderId, QualityRequirement, TaskType } from "@/types/optimizer";

interface WorkloadLineCardProps {
  index: number;
  control: Control<WorkloadFormInput>;
  setValue: UseFormSetValue<WorkloadFormInput>;
  errors: FieldErrors<WorkloadFormInput>;
  canRemove: boolean;
  onRemove: () => void;
}

function InferredTag({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <span className="inline-flex items-center gap-0.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 border border-amber-300/70">
      <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
      Inferred
    </span>
  );
}

export function WorkloadLineCard({
  index,
  control,
  setValue,
  errors,
  canRemove,
  onRemove,
}: WorkloadLineCardProps) {
  const line = useWatch({ control, name: `lines.${index}` });
  const inferred = React.useMemo(() => new Set<InferredFieldName>(line?.inferredFields ?? []), [line?.inferredFields]);

  const clearInferred = (field: InferredFieldName) => {
    if (!inferred.has(field)) return;
    const next = (line?.inferredFields ?? []).filter((f) => f !== field);
    setValue(`lines.${index}.inferredFields`, next, { shouldDirty: true });
  };

  const providerResult = providerIdSchema.safeParse(line?.provider);
  const provider = providerResult.success ? providerResult.data : null;
  const providerModels = provider ? getModelsByProvider(provider) : [];
  const modelCandidate = getModelById(line?.modelId ?? "");
  const selectedModel = modelCandidate?.provider === provider ? modelCandidate : undefined;
  const liveMonthlyCost = React.useMemo(() => {
    const parsed = workloadLineSchema.safeParse(line);
    if (!parsed.success || !selectedModel) return null;
    return computeBaseMonthlyCost(
      selectedModel,
      parsed.data.requestsPerMonth,
      parsed.data.avgInputTokens,
      parsed.data.avgOutputTokens
    ).total;
  }, [line, selectedModel]);
  const lineErrors = errors.lines?.[index];

  return (
    <Card className="overflow-hidden transition-shadow hover:shadow-[0_4px_12px_rgba(15,23,42,0.06)]">
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-slate-50/70 px-4 py-3 sm:px-5">
        <div className="flex flex-1 items-center gap-2.5 min-w-[200px]">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-900 font-mono text-xs font-semibold text-white">
            {index + 1}
          </span>
          <Controller
            control={control}
            name={`lines.${index}.name`}
            render={({ field }) => (
              <Input
                {...field}
                aria-label={`Workload line ${index + 1} name`}
                placeholder="e.g. Customer support bot"
                onChange={(e) => {
                  field.onChange(e);
                  clearInferred("name");
                }}
                className="h-8.5 max-w-sm border-transparent bg-transparent px-2 text-sm font-semibold hover:border-border focus-visible:bg-white focus-visible:border-input"
              />
            )}
          />
          <InferredTag show={inferred.has("name")} />
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <div className="text-[10px] font-medium uppercase tracking-wider text-slate-500">
              Current list/mo
            </div>
            <div className="font-mono text-sm font-bold text-foreground tabular-nums">
              {liveMonthlyCost === null ? "--" : formatCurrency(liveMonthlyCost)}
            </div>
          </div>
          {canRemove && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onRemove}
              aria-label={`Remove workload line ${index + 1}`}
              className="h-8 w-8 text-slate-400 hover:bg-red-50 hover:text-red-600"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>

      {/* Form Grid */}
      <div className="space-y-5 p-4 sm:p-5">
        {lineErrors?.name && (
          <p className="text-xs font-medium text-red-600">{lineErrors.name.message}</p>
        )}
        {lineErrors?.provider && (
          <p className="text-xs font-medium text-red-600">{lineErrors.provider.message}</p>
        )}
        {lineErrors?.modelId && (
          <p className="text-xs font-medium text-red-600">{lineErrors.modelId.message}</p>
        )}
        {/* Row 1: Provider, Model, Task Type, Quality Requirement */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {/* Provider */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor={`provider-${index}`}>Provider</Label>
              <InferredTag show={inferred.has("provider")} />
            </div>
            <Controller
              control={control}
              name={`lines.${index}.provider`}
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={(nextProvider: ProviderId) => {
                    field.onChange(nextProvider);
                    clearInferred("provider");
                    clearInferred("modelId");
                    const selectedModelId = "";
                    setValue(`lines.${index}.modelId`, selectedModelId, {
                      shouldDirty: true,
                      shouldValidate: true,
                    });
                  }}
                >
                  <SelectTrigger id={`provider-${index}`}>
                    <SelectValue placeholder="Provider" />
                  </SelectTrigger>
                  <SelectContent>
                    {ALL_PROVIDER_IDS.map((pid) => (
                      <SelectItem key={pid} value={pid}>
                        {PROVIDER_META[pid].label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>

          {/* Model */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor={`model-${index}`}>Current model</Label>
              <InferredTag show={inferred.has("modelId")} />
            </div>
            <Controller
              control={control}
              name={`lines.${index}.modelId`}
              render={({ field }) => (
                <Select
                  value={field.value}
                  disabled={!provider}
                  onValueChange={(val) => {
                    field.onChange(val);
                    clearInferred("modelId");
                  }}
                >
                  <SelectTrigger id={`model-${index}`}>
                    <SelectValue placeholder={provider ? "Select model" : "Select provider first"} />
                  </SelectTrigger>
                  <SelectContent>
                    {providerModels.map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        <span>{m.name}</span>
                        <span className="ml-2 text-xs text-slate-400">
                          {formatPricePerMillion(m.inputPer1M)} in / {formatPricePerMillion(m.outputPer1M)} out per 1M
                          {m.availability === "preview" ? " · Preview" : ""}
                          {m.recommendationStatus === "review-required" ? " · Evaluation review required" : ""}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>

          {/* Task Type */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor={`task-${index}`}>Task type</Label>
              <InferredTag show={inferred.has("taskType")} />
            </div>
            <Controller
              control={control}
              name={`lines.${index}.taskType`}
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={(val: TaskType) => {
                    field.onChange(val);
                    clearInferred("taskType");
                  }}
                >
                  <SelectTrigger id={`task-${index}`}>
                    <SelectValue placeholder="Task" />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(TASK_TYPE_META) as TaskType[]).map((t) => (
                      <SelectItem key={t} value={t}>
                        {TASK_TYPE_META[t].label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>

          {/* Quality requirement */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor={`quality-${index}`}>Quality bar</Label>
              <InferredTag show={inferred.has("qualityRequirement")} />
            </div>
            <Controller
              control={control}
              name={`lines.${index}.qualityRequirement`}
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={(val: QualityRequirement) => {
                    field.onChange(val);
                    clearInferred("qualityRequirement");
                  }}
                >
                  <SelectTrigger id={`quality-${index}`}>
                    <SelectValue placeholder="Quality requirement" />
                  </SelectTrigger>
                  <SelectContent>
                    {(["frontier", "balanced", "cheapest"] as QualityRequirement[]).map((q) => (
                      <SelectItem key={q} value={q}>
                        {QUALITY_REQ_META[q].label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>
        </div>

        {/* Row 2: Volume & token counts */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor={`requests-${index}`}>Requests / month</Label>
              <InferredTag show={inferred.has("requestsPerMonth")} />
            </div>
            <Controller
              control={control}
              name={`lines.${index}.requestsPerMonth`}
              render={({ field }) => (
                <Input
                  id={`requests-${index}`}
                  type="number"
                  min={1}
                  step={1}
                  inputMode="numeric"
                  className="font-mono tabular-nums"
                  value={field.value ?? ""}
                  onChange={(e) => {
                    field.onChange(e.target.value === "" ? "" : Number(e.target.value));
                    clearInferred("requestsPerMonth");
                  }}
                />
              )}
            />
            {lineErrors?.requestsPerMonth && (
              <p className="text-xs text-red-600">{lineErrors.requestsPerMonth.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor={`input-tok-${index}`}>Avg input tokens / req</Label>
              <InferredTag show={inferred.has("avgInputTokens")} />
            </div>
            <Controller
              control={control}
              name={`lines.${index}.avgInputTokens`}
              render={({ field }) => (
                <Input
                  id={`input-tok-${index}`}
                  type="number"
                  min={1}
                  step={1}
                  inputMode="numeric"
                  className="font-mono tabular-nums"
                  value={field.value ?? ""}
                  onChange={(e) => {
                    field.onChange(e.target.value === "" ? "" : Number(e.target.value));
                    clearInferred("avgInputTokens");
                  }}
                />
              )}
            />
            {lineErrors?.avgInputTokens && (
              <p className="text-xs text-red-600">{lineErrors.avgInputTokens.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor={`output-tok-${index}`}>Avg output tokens / req</Label>
              <InferredTag show={inferred.has("avgOutputTokens")} />
            </div>
            <Controller
              control={control}
              name={`lines.${index}.avgOutputTokens`}
              render={({ field }) => (
                <Input
                  id={`output-tok-${index}`}
                  type="number"
                  min={0}
                  step={1}
                  inputMode="numeric"
                  className="font-mono tabular-nums"
                  value={field.value ?? ""}
                  onChange={(e) => {
                    field.onChange(e.target.value === "" ? "" : Number(e.target.value));
                    clearInferred("avgOutputTokens");
                  }}
                />
              )}
            />
            {lineErrors?.avgOutputTokens && (
              <p className="text-xs text-red-600">{lineErrors.avgOutputTokens.message}</p>
            )}
          </div>
        </div>

        {/* Row 3: Caching prefix share & Batch-eligible share sliders */}
        <div className="grid grid-cols-1 gap-5 rounded-lg bg-slate-50/80 border border-border/70 p-3.5 sm:grid-cols-2">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Label htmlFor={`prefix-${index}`}>Repeated prefix (caching)</Label>
                <InferredTag show={inferred.has("repeatedPrefixShare")} />
              </div>
              <span className="font-mono text-xs font-semibold text-foreground tabular-nums">
                {Math.round(Number(line?.repeatedPrefixShare ?? 0))}%
              </span>
            </div>
            <Controller
              control={control}
              name={`lines.${index}.repeatedPrefixShare`}
              render={({ field }) => (
                <Slider
                  id={`prefix-${index}`}
                  aria-label={`Repeated prefix share for line ${index + 1}`}
                  min={0}
                  max={95}
                  step={5}
                  value={[Number(field.value) || 0]}
                  onValueChange={([v]) => {
                    field.onChange(v);
                    clearInferred("repeatedPrefixShare");
                  }}
                />
              )}
            />
            <p className="text-[11px] text-slate-500">
              System prompt or shared context reused across requests.
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Label htmlFor={`batch-${index}`}>Can wait 24h (batch API)</Label>
                <InferredTag show={inferred.has("batchEligibleShare")} />
              </div>
              <span className="font-mono text-xs font-semibold text-foreground tabular-nums">
                {Math.round(Number(line?.batchEligibleShare ?? 0))}%
              </span>
            </div>
            <Controller
              control={control}
              name={`lines.${index}.batchEligibleShare`}
              render={({ field }) => (
                <Slider
                  id={`batch-${index}`}
                  aria-label={`Batch eligible traffic share for line ${index + 1}`}
                  min={0}
                  max={100}
                  step={5}
                  value={[Number(field.value) || 0]}
                  onValueChange={([v]) => {
                    field.onChange(v);
                    clearInferred("batchEligibleShare");
                  }}
                />
              )}
            />
            <p className="text-[11px] text-slate-500">
              Nightly jobs, backfills, tagging, or async evals.
            </p>
          </div>
        </div>

        {/* Selected model capability strip */}
        {selectedModel && (
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
            <Info className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
            <span className="font-mono">
              {formatPricePerMillion(selectedModel.inputPer1M)} in / {formatPricePerMillion(selectedModel.outputPer1M)} out per 1M
            </span>
            <span>·</span>
            <Badge variant={selectedModel.cacheStatus === "supported" ? "savings" : "secondary"} className="text-[10px] py-0">
              {selectedModel.cacheStatus === "unsupported"
                ? "No prompt cache"
                : selectedModel.cacheStatus === "unknown"
                  ? "Cache support unverified"
                  : selectedModel.cacheStorageStatus === "priced" && selectedModel.cacheStorageHoursPerWrite === null
                    ? "Cache storage duration required"
                    : selectedModel.cacheMinPrefixTokens === null || selectedModel.cacheReadPer1M === null || selectedModel.defaultCacheWriteRatio === null
                      ? "Cache pricing incomplete"
                      : `Cache read ${formatPricePerMillion(selectedModel.cacheReadPer1M)}/1M`}
            </Badge>
            <Badge variant={selectedModel.batchStatus === "supported" ? "accent" : "secondary"} className="text-[10px] py-0">
              {selectedModel.batchStatus === "supported" && selectedModel.batchDiscount !== null
                ? `Batch -${Math.round(selectedModel.batchDiscount * 100)}%`
                : selectedModel.batchStatus === "unknown"
                  ? "Batch pricing unverified"
                  : "No batch API"}
            </Badge>
          </div>
        )}
      </div>
    </Card>
  );
}
