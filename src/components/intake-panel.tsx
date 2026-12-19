"use client";

import * as React from "react";
import { Sparkles, Loader2, AlertCircle, CheckCircle2, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { INTAKE_EXAMPLES } from "@/lib/presets";
import { INTAKE_MAX_CHARS } from "@/lib/schemas";
import { loadIntakeDraft, saveIntakeDraft } from "@/lib/storage";
import { WorkloadLineInput } from "@/types/optimizer";

interface IntakePanelProps {
  onExtracted: (lines: WorkloadLineInput[], assumptionsNote: string) => void;
  onFallbackToManual: () => void;
}

export function IntakePanel({ onExtracted, onFallbackToManual }: IntakePanelProps) {
  const [description, setDescription] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [successNote, setSuccessNote] = React.useState<string | null>(null);

  React.useEffect(() => {
    const saved = loadIntakeDraft();
    if (saved) setDescription(saved);
  }, []);

  const handleChange = (value: string) => {
    const clipped = value.slice(0, INTAKE_MAX_CHARS);
    setDescription(clipped);
    saveIntakeDraft(clipped);
    if (error) setError(null);
    if (successNote) setSuccessNote(null);
  };

  const handleParse = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = description.trim();
    if (trimmed.length < 10) {
      setError("Describe your workload in at least 10 characters, or pick an example below.");
      return;
    }

    setLoading(true);
    setError(null);
    setSuccessNote(null);

    try {
      const response = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: trimmed }),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        lines?: WorkloadLineInput[];
        assumptionsNote?: string;
        message?: string;
      };

      if (!response.ok || !data.ok || !Array.isArray(data.lines) || data.lines.length === 0) {
        setError(
          data.message ||
            "AI intake could not parse that description. Nothing was calculated — please review or enter manually below."
        );
        return;
      }

      const note =
        data.assumptionsNote ||
        "Fields marked 'Inferred' were estimated by AI. Please review and adjust before calculating.";
      setSuccessNote(note);
      onExtracted(data.lines, note);
    } catch {
      setError(
        "Network error reaching AI intake. TokenWise still works 100% deterministically — please use the manual form below."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-xl border border-indigo-200/80 bg-gradient-to-br from-indigo-50/70 via-white to-emerald-50/40 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-indigo-600 text-white">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <h3 className="text-base font-semibold text-foreground">
              Describe your LLM stack in plain English
            </h3>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Don&apos;t know your exact token counts? Write what you run. We extract structured fields for you to review <strong className="font-semibold text-slate-800">before</strong> any cost is calculated.
          </p>
        </div>
        <Badge variant="accent">Only place AI is used</Badge>
      </div>

      <form onSubmit={handleParse} className="space-y-3">
        <div className="relative">
          <label htmlFor="plain-english-intake" className="sr-only">
            Describe your LLM workload in plain English
          </label>
          <Textarea
            id="plain-english-intake"
            value={description}
            onChange={(e) => handleChange(e.target.value)}
            placeholder={INTAKE_EXAMPLES[0]}
            maxLength={INTAKE_MAX_CHARS}
            className="min-h-[104px] bg-white pr-4 text-[14px]"
          />
          <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500">
            <span>Structured JSON validated with Zod · capped for cost safety</span>
            <span className="tabular-nums font-mono">
              {description.length}/{INTAKE_MAX_CHARS}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-slate-500 mr-1">Try an example:</span>
          {INTAKE_EXAMPLES.map((example, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleChange(example)}
              className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:border-indigo-300 hover:bg-indigo-50/70 hover:text-indigo-800 transition-colors cursor-pointer"
            >
              {idx === 0
                ? "Support bot + ticket tagger"
                : idx === 1
                  ? "PR reviewer + call summaries"
                  : "RAG Q&A + email classifier"}
            </button>
          ))}
        </div>

        {error && (
          <div
            role="alert"
            className="flex flex-col gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-sm text-amber-950 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
              <p className="leading-snug">{error}</p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onFallbackToManual}
              className="shrink-0 border-amber-300 bg-white hover:bg-amber-100/60"
            >
              Use manual form
            </Button>
          </div>
        )}

        {successNote && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-950"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <div>
              <p className="font-medium">Extracted below for your review — nothing calculated yet.</p>
              <p className="mt-0.5 text-xs text-emerald-800">{successNote}</p>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={onFallbackToManual}
            className="text-xs font-medium text-slate-600 hover:text-foreground underline underline-offset-4 cursor-pointer"
          >
            Skip AI and enter numbers manually
          </button>
          <Button type="submit" disabled={loading || description.trim().length < 10} className="min-w-[170px]">
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Extracting fields…
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Extract workload
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
