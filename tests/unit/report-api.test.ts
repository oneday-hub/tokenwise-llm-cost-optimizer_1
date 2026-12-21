import { describe, expect, it, vi } from "vitest";

const reportMocks = vi.hoisted(() => ({
  getPublicReportById: vi.fn(),
}));

vi.mock("@/lib/supabase", () => ({
  getPublicReportById: reportMocks.getPublicReportById,
}));

import { GET } from "@/app/api/reports/[id]/route";
import { ReportStorageUnavailableError } from "@/lib/report-storage";

function context(id: string) {
  return { params: Promise.resolve({ id }) };
}

describe("GET /api/reports/[id] storage outcomes", () => {
  it("returns 404 only when the report is confirmed missing", async () => {
    reportMocks.getPublicReportById.mockResolvedValueOnce(null);
    const response = await GET(new Request("http://localhost/api/reports/report123"), context("report123"));
    const payload = await response.json();

    expect(response.status).toBe(404);
    expect(payload.code).toBeUndefined();
    expect(payload.message).toBe("Report not found.");
  });

  it("returns 503 when report storage is unavailable", async () => {
    reportMocks.getPublicReportById.mockRejectedValueOnce(
      new ReportStorageUnavailableError("private database diagnostic")
    );
    const response = await GET(new Request("http://localhost/api/reports/report123"), context("report123"));
    const payload = await response.json();

    expect(response.status).toBe(503);
    expect(payload.code).toBe("REPORT_STORAGE_UNAVAILABLE");
    expect(payload.message).toContain("temporarily unavailable");
    expect(JSON.stringify(payload)).not.toContain("private database diagnostic");
  });

  it("returns the public report without adding private lead data", async () => {
    reportMocks.getPublicReportById.mockResolvedValueOnce({
      id: "report123",
      title: "Public report",
      createdAt: "2026-12-21T00:00:00.000Z",
      report: { currentMonthlyCost: 42 },
    });
    const response = await GET(new Request("http://localhost/api/reports/report123"), context("report123"));
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.report).toEqual({
      id: "report123",
      title: "Public report",
      createdAt: "2026-12-21T00:00:00.000Z",
      report: { currentMonthlyCost: 42 },
    });
    expect(payload.report).not.toHaveProperty("email");
    expect(payload.report).not.toHaveProperty("companyName");
  });
});
