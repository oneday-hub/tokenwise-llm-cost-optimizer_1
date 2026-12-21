import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkloadLineInput } from "@/types/optimizer";

const supabaseMocks = vi.hoisted(() => ({
  createClient: vi.fn(),
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: supabaseMocks.createClient,
}));

import {
  getPublicReportById,
  hashIp,
  saveReportAndLead,
} from "@/lib/supabase";
import {
  getReportStorageMode,
  ReportStorageUnavailableError,
} from "@/lib/report-storage";

function configureFakeSupabase(
  response: { data: unknown; error: unknown },
  rpcResponse: { data: unknown; error: unknown } = {
    data: null,
    error: null,
  }
) {
  const query = {
    select: vi.fn(),
    eq: vi.fn(),
    maybeSingle: vi.fn().mockResolvedValue(response),
  };

  query.select.mockReturnValue(query);
  query.eq.mockReturnValue(query);

  const from = vi.fn().mockReturnValue(query);
  const rpc = vi.fn().mockResolvedValue(rpcResponse);

  supabaseMocks.createClient.mockReturnValue({
    from,
    rpc,
  });

  return { query, from, rpc };
}

describe("production-safe report storage selection", () => {
  beforeEach(() => {
    supabaseMocks.createClient.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("uses local-demo storage in development when Supabase is not configured", () => {
    expect(getReportStorageMode({ NODE_ENV: "development" })).toBe("local-demo");
  });

  it("allows local-demo storage in automated tests", () => {
    expect(getReportStorageMode({ NODE_ENV: "test" })).toBe("local-demo");
  });

  it("requires Supabase in production when both credentials are missing", () => {
    expect(() => getReportStorageMode({ NODE_ENV: "production" })).toThrow(
      ReportStorageUnavailableError
    );
  });

  it("rejects partial Supabase configuration instead of falling back to local files", () => {
    expect(() =>
      getReportStorageMode({
        NODE_ENV: "development",
        NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
      })
    ).toThrow(ReportStorageUnavailableError);
  });

  it("selects Supabase when both credentials are explicitly configured", () => {
    expect(
      getReportStorageMode({
        NODE_ENV: "production",
        NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
        SUPABASE_SERVICE_ROLE_KEY: "server-only-test-key",
      })
    ).toBe("supabase");
  });

  it("does not fall back to local files when a production save has no Supabase configuration", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");

    await expect(
      saveReportAndLead({
        id: "report123",
        title: "Test report",
        workloadLines: [],
        report: {} as never,
        lead: {
          email: "tester@example.com",
          intent: "save_report",
          ip: "127.0.0.1",
        },
      })
    ).rejects.toBeInstanceOf(ReportStorageUnavailableError);
    expect(supabaseMocks.createClient).not.toHaveBeenCalled();
  });

  it("throws on a database read error instead of reporting a false 404", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "server-only-test-key");
    configureFakeSupabase({ data: null, error: { message: "database unavailable" } });

    await expect(getPublicReportById("report123")).rejects.toBeInstanceOf(
      ReportStorageUnavailableError
    );
  });

  it("returns null only when Supabase confirms that the report does not exist", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "server-only-test-key");
    configureFakeSupabase({ data: null, error: null });

    await expect(getPublicReportById("report123")).resolves.toBeNull();
  });

  it("returns only public report fields from the database result", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "server-only-test-key");
    configureFakeSupabase({
      data: {
        id: "report123",
        title: "Public report",
        report_json: { currentMonthlyCost: 42 },
        created_at: "2026-12-21T00:00:00.000Z",
        email: "private@example.com",
        company_name: "Private Co",
      },
      error: null,
    });

    const record = await getPublicReportById("report123");
    expect(record).toEqual({
      id: "report123",
      title: "Public report",
      createdAt: "2026-12-21T00:00:00.000Z",
      report: { currentMonthlyCost: 42 },
    });
    expect(record).not.toHaveProperty("email");
    expect(record).not.toHaveProperty("company_name");
  });


it("saves the report and lead through one atomic RPC call", async () => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "server-only-test-key");

  const fake = configureFakeSupabase({
    data: null,
    error: null,
  });
  const workloadLines: WorkloadLineInput[] = [];
  const report = {
    currentMonthlyCost: 125.5,
    monthlyListSavings: 25.25,
    savingsBand: "moderate",
  } as never;

  const result = await saveReportAndLead({
    id: "report123",
    title: "Atomic report",
    workloadLines,
    report,
    lead: {
      email: "TESTER@EXAMPLE.COM",
      companyName: "Example Co",
      role: "CTO",
      monthlySpendBand: "2000_10000",
      intent: "meterline_call",
      ip: "127.0.0.1",
    },
  });

  expect(result).toEqual({ savedTo: "supabase" });

  expect(fake.rpc).toHaveBeenCalledTimes(1);
  expect(fake.rpc).toHaveBeenCalledWith("save_report_and_lead", {
    p_report_id: "report123",
    p_title: "Atomic report",
    p_workload_lines: workloadLines,
    p_report_json: report,
    p_current_monthly_cost: 125.5,
    p_monthly_list_savings: 25.25,
    p_savings_band: "moderate",
    p_email: "tester@example.com",
    p_company_name: "Example Co",
    p_role: "CTO",
    p_monthly_spend_band: "2000_10000",
    p_intent: "meterline_call",
    p_ip_hash: hashIp("127.0.0.1"),
  });

  expect(fake.from).not.toHaveBeenCalled();
});

it("reports storage failure when the atomic RPC call fails", async () => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "server-only-test-key");

  const fake = configureFakeSupabase(
    { data: null, error: null },
    { data: null, error: { message: "database transaction failed" } }
  );

  await expect(
    saveReportAndLead({
      id: "report123",
      title: "Atomic report",
      workloadLines: [],
      report: {
        currentMonthlyCost: 125.5,
        monthlyListSavings: 25.25,
        savingsBand: "moderate",
      } as never,
      lead: {
        email: "tester@example.com",
        intent: "save_report",
        ip: "127.0.0.1",
      },
    })
  ).rejects.toBeInstanceOf(ReportStorageUnavailableError);

  expect(fake.rpc).toHaveBeenCalledTimes(1);
  expect(fake.from).not.toHaveBeenCalled();
});

});
