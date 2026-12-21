"use client";

import * as React from "react";
import Link from "next/link";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Mail,
  CheckCircle2,
  Loader2,
  ArrowRight,
  Bell,
  ShieldCheck,
  ExternalLink,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { leadCaptureSchema } from "@/lib/schemas";
import { LeadSubmissionResponse, OptimizationReport, WorkloadLineInput } from "@/types/optimizer";
import { formatCurrency } from "@/lib/utils";
import { getMeterlineBookingUrl } from "@/lib/booking-url";
import { z } from "zod";

type LeadFormValues = z.input<typeof leadCaptureSchema>;

interface LeadCaptureCardProps {
  lines: WorkloadLineInput[];
  report: OptimizationReport;
  mode: "high" | "moderate" | "minimal";
}

export function LeadCaptureCard({ lines, report, mode }: LeadCaptureCardProps) {
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<LeadSubmissionResponse | null>(null);
  const bookingUrl = getMeterlineBookingUrl();

  const intent: "save_report" | "meterline_call" | "price_alerts" =
    mode === "high" ? "meterline_call" : mode === "minimal" ? "price_alerts" : "save_report";

  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<LeadFormValues>({
    resolver: zodResolver(leadCaptureSchema),
    defaultValues: {
      email: "",
      companyName: "",
      role: "",
      monthlySpendBand: undefined,
      intent,
      website: "",
    },
  });

  const onSubmit = async (values: LeadFormValues) => {
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lead: { ...values, intent },
          lines,
        }),
      });

      const data = (await response.json()) as LeadSubmissionResponse & {
        ok?: boolean;
        message?: string;
      };

      if (!response.ok || !data.ok) {
        setError(data.message || "Could not save your report. Please try again.");
        return;
      }

      setResult({
        id: data.id,
        shareUrl: data.shareUrl,
        savedTo: data.savedTo,
        emailStatus: data.emailStatus,
        emailMessage: data.emailMessage,
      });
    } catch {
      setError("Network error while saving report. Please check your connection and retry.");
    } finally {
      setSubmitting(false);
    }
  };

  if (result) {
    return (
      <Card className="border-emerald-200 bg-emerald-50/70">
        <CardContent className="p-6 space-y-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" aria-hidden="true" />
            <div className="space-y-1">
              <h3 className="text-lg font-semibold text-emerald-950">
                {mode === "minimal"
                  ? "Your price-update interest was recorded"
                  : "Your shareable report is live"}
              </h3>
              <p className="text-sm text-emerald-900">
                {mode === "minimal"
                  ? "Your report and interest in future provider price updates have been recorded. Automated price monitoring and alerts are not active yet."
                  : result.emailStatus === "sent"
                    ? "We emailed the private link to your inbox. Your public share URL strips email and company name automatically."
                    : result.emailMessage ||
                      "Your report link is ready below. Share URLs strip email and company name automatically."}
              </p>
              {mode === "minimal" && result.emailStatus === "sent" && (
                <p className="text-sm text-emerald-900">
                  We also emailed your saved report link. That email does not activate price alerts.
                </p>
              )}
              {result.emailStatus !== "sent" && result.emailMessage && (
                <p className="text-xs text-emerald-800">{result.emailMessage}</p>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <code className="flex-1 truncate rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs font-mono text-slate-800">
              {result.shareUrl}
            </code>
            <div className="flex items-center gap-2">
              <Button asChild variant="savings" size="sm">
                <Link href={`/report/${result.id}`}>
                  Open public report
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </Button>
              {mode === "high" && bookingUrl && (
                <Button asChild variant="outline" size="sm" className="bg-white">
                  <a
                    href={bookingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Book call
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </Button>
              )}
            </div>
          </div>

          {result.savedTo === "local-demo" && (
            <p className="text-[11px] text-emerald-800/80">
              Demo storage mode: saved locally because Supabase env vars are not set in this environment.
            </p>
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card
      id="save-report"
      className={
        mode === "high"
          ? "border-slate-900/20 bg-white shadow-md"
          : mode === "minimal"
            ? "border-indigo-200 bg-indigo-50/40"
            : "border-border bg-white"
      }
    >
      <CardHeader>
        <div className="flex items-center gap-2">
          <span
            className={
              mode === "high"
                ? "flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white"
                : mode === "minimal"
                  ? "flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white"
                  : "flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white"
            }
          >
            {mode === "minimal" ? (
              <Bell className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Mail className="h-4 w-4" aria-hidden="true" />
            )}
          </span>
          <div>
            <CardTitle>
              {mode === "high"
                ? `Save report & unlock ${formatCurrency(report.meterlineDiscountMonthly)}/mo more with Meterline`
                : mode === "minimal"
                  ? "Register interest in future price updates"
                  : "Save & share this cost breakdown"}
            </CardTitle>
            <CardDescription className="mt-0.5">
              {mode === "high"
                ? "Get a public link (company & email stripped) for your team, plus optional access to Meterline's flat 20% committed-use API capacity."
                : mode === "minimal"
                  ? "Your email and report will be saved as interest in future provider-price updates. Automated price monitoring and notifications are not active yet."
                  : "Email yourself a permanent shareable URL with a live Open Graph preview image. Company name and email stay private."}
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {/* Hidden honeypot against bots */}
          <div className="hidden" aria-hidden="true">
            <label htmlFor="lead-website">Website</label>
            <input id="lead-website" tabIndex={-1} autoComplete="off" {...register("website")} />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="lead-email">
                Work email <span className="text-red-500">*</span>
              </Label>
              <Input
                id="lead-email"
                type="email"
                placeholder="alex@company.com"
                autoComplete="email"
                {...register("email")}
              />
              {errors.email && (
                <p className="text-xs font-medium text-red-600">{errors.email.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lead-company">Company name (optional, kept private)</Label>
              <Input
                id="lead-company"
                type="text"
                placeholder="Acme Labs"
                autoComplete="organization"
                {...register("companyName")}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lead-role">Role (optional)</Label>
              <Input
                id="lead-role"
                type="text"
                placeholder="CTO, Staff Engineer, Founder..."
                {...register("role")}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lead-spend">Monthly LLM spend band (optional)</Label>
              <Controller
                control={control}
                name="monthlySpendBand"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="lead-spend">
                      <SelectValue placeholder="Select spend range" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="under_500">Under $500 / mo</SelectItem>
                      <SelectItem value="500_2000">$500 – $2,000 / mo</SelectItem>
                      <SelectItem value="2000_10000">$2,000 – $10,000 / mo</SelectItem>
                      <SelectItem value="10000_50000">$10,000 – $50,000 / mo</SelectItem>
                      <SelectItem value="over_50000">Over $50,000 / mo</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {error}
            </p>
          )}

          <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" aria-hidden="true" />
              <span>Public share links strip your email &amp; company name automatically.</span>
            </div>

            <Button
              type="submit"
              variant={mode === "high" ? "savings" : "default"}
              disabled={submitting}
              className="w-full sm:w-auto min-w-[200px]"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Generating link…
                </>
              ) : mode === "high" ? (
                <>
                  Save report &amp; get share link
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </>
              ) : mode === "minimal" ? (
                <>
                  <Bell className="h-4 w-4" aria-hidden="true" />
                  Register interest
                </>
              ) : (
                <>
                  Email my shareable report
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </>
              )}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
