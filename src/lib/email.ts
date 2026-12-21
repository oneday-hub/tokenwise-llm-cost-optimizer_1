import { Resend } from "resend";
import { OptimizationReport } from "@/types/optimizer";
import { formatCurrency } from "@/lib/utils";

export interface ReportEmailCopy {
  subject: string;
  intro: string;
  interestNotice: string | null;
}

/**
 * Keeps confirmation email copy aligned with the actual feature state.
 * "price_alerts" currently records interest only; it does not create an
 * active provider-price monitoring subscription.
 */
export function getReportEmailCopy(params: {
  title: string;
  intent: "save_report" | "meterline_call" | "price_alerts";
  annualSavings: string;
}): ReportEmailCopy {
  const safeTitle = params.title.replace(/[\\r\\n]+/g, " ").trim();

  if (params.intent === "price_alerts") {
    return {
      subject: `Your TokenWise price-update interest was recorded — ${safeTitle}`,
      intro:
        "Your saved LLM cost breakdown is below. Your public report link does not expose your email or company name.",
      interestNotice:
        "You registered interest in future provider-price updates. This is an interest record only; automated provider-price monitoring and email alerts are not active yet.",
    };
  }

  return {
    subject: `Your TokenWise LLM Cost Report: save ${params.annualSavings}/yr`,
    intro:
      "Here is your saved LLM cost breakdown. Share links strip your email and company name automatically.",
    interestNotice: null,
  };
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export async function sendReportEmail(params: {
  to: string;
  shareUrl: string;
  title: string;
  report: OptimizationReport;
  intent: "save_report" | "meterline_call" | "price_alerts";
}): Promise<{ status: "sent" | "skipped" | "failed"; message?: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return {
      status: "skipped",
      message: "Report saved. Transactional email skipped (RESEND_API_KEY not configured).",
    };
  }

  const from = process.env.RESEND_FROM_EMAIL || "TokenWise by Meterline <onboarding@resend.dev>";
  const resend = new Resend(apiKey);

  const safeTitle = escapeHtml(params.title);
  const safeUrl = escapeHtml(params.shareUrl);
  const currentMonthly = formatCurrency(params.report.currentMonthlyCost);
  const optimizedMonthly = formatCurrency(params.report.optimizedListMonthlyCost);
  const annualSavings = formatCurrency(params.report.annualListSavings);

  const emailCopy = getReportEmailCopy({
    title: params.title,
    intent: params.intent,
    annualSavings,
  });

  const meterlineBlock =
    params.report.savingsBand === "high"
      ? `
        <div style="margin-top:20px;padding:16px;background:#ecfdf5;border:1px solid #a7f3d0;border-radius:10px;">
          <p style="margin:0 0 6px;font-weight:600;color:#065f46;">Unlock an extra ${formatCurrency(params.report.meterlineDiscountMonthly)}/mo with Meterline</p>
          <p style="margin:0;color:#065f46;font-size:14px;">Because your savings exceed $1,000/month, your workload qualifies for Meterline's flat 20% committed-use API discount and routing gateway.</p>
        </div>`
      : "";

  const html = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#0f172a;background:#ffffff;">
      <p style="font-size:12px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:#059669;margin:0 0 8px;">TokenWise by Meterline</p>
      <h1 style="font-size:24px;margin:0 0 8px;line-height:1.25;">${safeTitle}</h1>
      <p style="color:#475569;font-size:15px;margin:0 0 20px;">${escapeHtml(emailCopy.intro)}</p>
      ${emailCopy.interestNotice ? `
        <div style="margin:0 0 20px;padding:14px 16px;background:#fffbeb;border:1px solid #fcd34d;border-radius:10px;">
          <p style="margin:0;color:#92400e;font-size:14px;line-height:1.5;">${escapeHtml(emailCopy.interestNotice)}</p>
        </div>` : ""}

      <table style="width:100%;border-collapse:collapse;margin-bottom:20px;">
        <tr>
          <td style="padding:14px;border:1px solid #e2e8f0;border-radius:8px;width:33%;">
            <div style="font-size:12px;color:#64748b;">Current / mo</div>
            <div style="font-size:20px;font-weight:700;margin-top:4px;">${currentMonthly}</div>
          </td>
          <td style="padding:14px;border:1px solid #e2e8f0;width:33%;">
            <div style="font-size:12px;color:#64748b;">Optimised / mo</div>
            <div style="font-size:20px;font-weight:700;color:#059669;margin-top:4px;">${optimizedMonthly}</div>
          </td>
          <td style="padding:14px;border:1px solid #e2e8f0;width:33%;">
            <div style="font-size:12px;color:#64748b;">Annual savings</div>
            <div style="font-size:20px;font-weight:700;color:#059669;margin-top:4px;">${annualSavings}</div>
          </td>
        </tr>
      </table>

      <a href="${safeUrl}" style="display:inline-block;background:#0f172a;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:12px 20px;border-radius:8px;">
        Open shareable report →
      </a>
      ${meterlineBlock}
      <p style="margin-top:28px;font-size:12px;color:#94a3b8;line-height:1.5;">
        Pricing is deterministic and based on published API rates checked 2026-12-19. You received this email because you requested your TokenWise report.
      </p>
    </div>
  `;

  try {
    const { error } = await resend.emails.send({
      from,
      to: params.to,
      subject: emailCopy.subject,
      html,
    });
    if (error) {
      return { status: "failed", message: error.message };
    }
    return { status: "sent" };
  } catch (err) {
    return {
      status: "failed",
      message: err instanceof Error ? err.message : "Failed to send email via Resend",
    };
  }
}
