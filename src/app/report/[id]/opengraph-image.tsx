import { ImageResponse } from "next/og";
import { getPublicReportById } from "@/lib/supabase";
import { formatCurrency, getBaseUrl } from "@/lib/utils";

export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "TokenWise LLM Cost Optimization Report";

export default async function OpenGraphImage(context: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await context.params;
  const displayHost = new URL(getBaseUrl()).host;
  const record = await getPublicReportById(id);

  const annualSavings = record ? formatCurrency(record.report.annualListSavings) : "$0";
  const currentMonthly = record ? formatCurrency(record.report.currentMonthlyCost) : "$0";
  const optimizedMonthly = record ? formatCurrency(record.report.optimizedListMonthlyCost) : "$0";
  const pct = record ? `${record.report.savingsPercentList}%` : "0%";
  const lineCount = record ? record.report.lines.length : 0;
  const isMinimal = record?.report.savingsBand === "minimal";

  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#0f172a",
          backgroundImage:
            "radial-gradient(circle at 85% 15%, rgba(16,185,129,0.22), transparent 45%), radial-gradient(circle at 15% 85%, rgba(99,102,241,0.18), transparent 45%)",
          padding: "60px 68px",
          color: "#f8fafc",
          fontFamily: "system-ui, -apple-system, sans-serif",
        }}
      >
        {/* Top brand bar */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div
              style={{
                width: "44px",
                height: "44px",
                borderRadius: "10px",
                backgroundColor: "#10b981",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#0f172a",
                fontWeight: 900,
                fontSize: "24px",
              }}
            >
              T
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "26px", fontWeight: 700, letterSpacing: "-0.02em" }}>
                TokenWise
              </span>
              <span style={{ fontSize: "14px", color: "#94a3b8" }}>
                Free LLM Cost Optimizer by Meterline
              </span>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              padding: "10px 20px",
              borderRadius: "999px",
              backgroundColor: "rgba(16,185,129,0.15)",
              border: "1px solid rgba(52,211,153,0.4)",
              color: "#6ee7b7",
              fontSize: "18px",
              fontWeight: 600,
            }}
          >
            {isMinimal ? "Already Efficient Stack" : `${pct} List-Price Savings Found`}
          </div>
        </div>

        {/* Hero savings figure */}
        <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          <span style={{ fontSize: "22px", color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.08em" }}>
            {isMinimal ? "Honest Audit Result" : "Potential Annual Savings"}
          </span>
          <span
            style={{
              fontSize: isMinimal ? "68px" : "98px",
              fontWeight: 800,
              letterSpacing: "-0.04em",
              color: isMinimal ? "#e2e8f0" : "#34d399",
              lineHeight: 1,
            }}
          >
            {isMinimal ? "Stack already lean" : `${annualSavings} / yr`}
          </span>
          <span style={{ fontSize: "26px", color: "#cbd5e1", marginTop: "4px" }}>
            {currentMonthly}/mo current → {optimizedMonthly}/mo optimised across {lineCount}{" "}
            {lineCount === 1 ? "workload" : "workloads"}
          </span>
        </div>

        {/* Footer metadata */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(148,163,184,0.22)",
            paddingTop: "24px",
            fontSize: "18px",
            color: "#94a3b8",
          }}
        >
          <span>Deterministic math · Zero double-counting · PII stripped</span>
          <span style={{ color: "#e2e8f0", fontWeight: 600 }}>
            {displayHost}
          </span>
        </div>
      </div>
    ),
    { ...size }
  );
}
