import { NextResponse } from "next/server";
import { calculateOptimizationReport } from "@/lib/cost-engine";
import { sendReportEmail } from "@/lib/email";
import { enforceRateLimit, getClientIp } from "@/lib/rate-limit";
import { saveReportRequestSchema } from "@/lib/schemas";
import { saveReportAndLead } from "@/lib/supabase";
import { ReportStorageUnavailableError } from "@/lib/report-storage";
import { getBaseUrl, makeShareId } from "@/lib/utils";

export const runtime = "nodejs";

const LEAD_RATE_LIMIT_MAX = 8;
const LEAD_RATE_LIMIT_WINDOW_SEC = 60 * 10; // 8 submissions per 10 min per IP

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, message: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = saveReportRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        message: parsed.error.issues[0]?.message ?? "Please check your email and workload fields.",
      },
      { status: 400 }
    );
  }

  // Honeypot anti-bot check (website field must be empty).
  if (parsed.data.lead.website && parsed.data.lead.website.length > 0) {
    return NextResponse.json({ ok: false, message: "Submission rejected." }, { status: 400 });
  }

  const ip = getClientIp(request);
  const rateLimit = await enforceRateLimit("lead", ip, LEAD_RATE_LIMIT_MAX, LEAD_RATE_LIMIT_WINDOW_SEC);
  if (rateLimit.backend === "unavailable") {
    return NextResponse.json(
      {
        ok: false,
        message: "Report saving is temporarily unavailable because distributed abuse protection cannot be reached. Please try again later.",
      },
      { status: 503 }
    );
  }
  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        ok: false,
        message: `Too many report saves from your network. Please wait ${rateLimit.retryAfterSeconds}s and try again.`,
      },
      { status: 429, headers: { "Retry-After": String(rateLimit.retryAfterSeconds) } }
    );
  }

  // ALWAYS recompute deterministically on the server — never trust client-supplied savings math!
  const report = calculateOptimizationReport(parsed.data.lines);
  const id = makeShareId();
  const title =
    parsed.data.title ||
    (parsed.data.lines.length === 1
      ? `${parsed.data.lines[0].name} — Cost Report`
      : `${parsed.data.lines.length}-Workload LLM Cost Audit`);

  try {
    const { savedTo } = await saveReportAndLead({
      id,
      title,
      workloadLines: parsed.data.lines,
      report,
      lead: {
        email: parsed.data.lead.email,
        companyName: parsed.data.lead.companyName,
        role: parsed.data.lead.role,
        monthlySpendBand: parsed.data.lead.monthlySpendBand,
        intent: parsed.data.lead.intent,
        ip,
      },
    });

    const shareUrl = `${getBaseUrl()}/report/${id}`;
    const emailResult = await sendReportEmail({
      to: parsed.data.lead.email,
      shareUrl,
      title,
      report,
      intent: parsed.data.lead.intent,
    });

    return NextResponse.json({
      ok: true,
      id,
      shareUrl,
      savedTo,
      emailStatus: emailResult.status,
      emailMessage: emailResult.message,
    });
  } catch (error) {
    if (error instanceof ReportStorageUnavailableError) {
      return NextResponse.json(
        {
          ok: false,
          code: "REPORT_STORAGE_UNAVAILABLE",
          message: "Report storage is temporarily unavailable. Your report was not confirmed as saved. Please try again later.",
        },
        { status: 503 }
      );
    }

    console.error("Unexpected error while saving a report.", error);
    return NextResponse.json(
      { ok: false, code: "REPORT_SAVE_FAILED", message: "Could not save your report right now. Please try again later." },
      { status: 500 }
    );
  }
}
