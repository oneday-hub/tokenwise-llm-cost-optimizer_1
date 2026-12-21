import { describe, expect, it } from "vitest";
import { getReportEmailCopy } from "@/lib/email";

describe("report email copy", () => {
  it("does not claim price alerts are active when only interest is recorded", () => {
    const copy = getReportEmailCopy({
      title: "Already efficient stack",
      intent: "price_alerts",
      annualSavings: "$0.00",
    });

    expect(copy.subject).toContain("price-update interest was recorded");
    expect(copy.subject).not.toContain("alerts enabled");
    expect(copy.interestNotice).toContain("interest record only");
    expect(copy.interestNotice).toContain("not active yet");
  });

  it("keeps standard report email copy for report-save intent", () => {
    const copy = getReportEmailCopy({
      title: "Support workload",
      intent: "save_report",
      annualSavings: "$1,250.00",
    });

    expect(copy.subject).toContain("$1,250.00/yr");
    expect(copy.interestNotice).toBeNull();
  });
});
