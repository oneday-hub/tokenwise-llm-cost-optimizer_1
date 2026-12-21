import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { OptimizationReport, PublicReportRecord, WorkloadLineInput } from "@/types/optimizer";
import { getReportStorageMode, ReportStorageUnavailableError } from "@/lib/report-storage";


const LOCAL_STORE_DIR = path.join(process.cwd(), ".tokenwise-data");
const LOCAL_STORE_FILE = path.join(LOCAL_STORE_DIR, "reports.json");

interface StoredReportEntry {
  id: string;
  createdAt: string;
  title: string;
  workloadLines: WorkloadLineInput[];
  report: OptimizationReport;
  lead?: {
    email: string;
    companyName?: string;
    role?: string;
    monthlySpendBand?: string;
    intent?: string;
    ipHash?: string;
  };
}

function getSupabaseAdmin(): SupabaseClient | null {
  if (getReportStorageMode() === "local-demo") return null;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!.trim();

  try {
    return createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  } catch (error) {
    throw new ReportStorageUnavailableError(
      "Supabase report storage could not be initialized. Check the server configuration.",
      { cause: error }
    );
  }
}

export function hashIp(ip: string): string {
  return createHash("sha256").update(`tokenwise:${ip}`).digest("hex").slice(0, 16);
}

function getNodeErrorCode(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null || !("code" in error)) return undefined;
  return typeof error.code === "string" ? error.code : undefined;
}

async function readLocalStore(): Promise<Record<string, StoredReportEntry>> {
  let raw: string;
  try {
    raw = await readFile(LOCAL_STORE_FILE, "utf8");
  } catch (error) {
    if (getNodeErrorCode(error) === "ENOENT") return {};
    throw new ReportStorageUnavailableError(
      "Local demo report storage could not be read.",
      { cause: error }
    );
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      throw new Error("The local report store must contain a JSON object.");
    }
    return parsed as Record<string, StoredReportEntry>;
  } catch (error) {
    throw new ReportStorageUnavailableError(
      "The local demo report store is invalid and cannot be read.",
      { cause: error }
    );
  }
}

async function writeLocalStore(data: Record<string, StoredReportEntry>): Promise<void> {
  try {
    await mkdir(LOCAL_STORE_DIR, { recursive: true });
    await writeFile(LOCAL_STORE_FILE, JSON.stringify(data, null, 2), "utf8");
  } catch (error) {
    throw new ReportStorageUnavailableError(
      "Local demo report storage could not be written.",
      { cause: error }
    );
  }
}

export async function saveReportAndLead(params: {
  id: string;
  title: string;
  workloadLines: WorkloadLineInput[];
  report: OptimizationReport;
  lead: {
    email: string;
    companyName?: string;
    role?: string;
    monthlySpendBand?: string;
    intent: "save_report" | "meterline_call" | "price_alerts";
    ip: string;
  };

}): Promise<{ savedTo: "supabase" | "local-demo" }> {
  const supabase = getSupabaseAdmin();
  const ipHash = hashIp(params.lead.ip);

  if (supabase) {
    const { error } = await supabase.rpc("save_report_and_lead", {
      p_report_id: params.id,
      p_title: params.title,
      p_workload_lines: params.workloadLines,
      p_report_json: params.report,
      p_current_monthly_cost: params.report.currentMonthlyCost,
      p_monthly_list_savings: params.report.monthlyListSavings,
      p_savings_band: params.report.savingsBand,
      p_email: params.lead.email.toLowerCase(),
      p_company_name: params.lead.companyName || null,
      p_role: params.lead.role || null,
      p_monthly_spend_band: params.lead.monthlySpendBand || null,
      p_intent: params.lead.intent,
      p_ip_hash: ipHash,
    });

    if (error) {
      throw new ReportStorageUnavailableError(
        "The report and its lead details could not be saved. Please try again later.",
        { cause: error }
      );
    }

    return { savedTo: "supabase" };
  }

    // Local JSON persistence is only available in development and automated tests.
  const store = await readLocalStore();

  store[params.id] = {
    id: params.id,
    createdAt: new Date().toISOString(),
    title: params.title,
    workloadLines: params.workloadLines,
    report: params.report,
    lead: {
      email: params.lead.email.toLowerCase(),
      companyName: params.lead.companyName,
      role: params.lead.role,
      monthlySpendBand: params.lead.monthlySpendBand,
      intent: params.lead.intent,
      ipHash,
    },
  };

  await writeLocalStore(store);
  return { savedTo: "local-demo" };
}


/**
 * Fetches a public report by ID.
 *
 * PRIVACY GUARANTEE:
 * Email, company name, role, and IP hash are NEVER returned.
 *
 * Returns null only when the ID is invalid or the report genuinely
 * does not exist. Storage/configuration failures are raised as
 * ReportStorageUnavailableError.
 */
export async function getPublicReportById(
  id: string
): Promise<PublicReportRecord | null> {
  if (!/^[a-z0-9]{6,20}$/i.test(id)) {
    return null;
  }

  const supabase = getSupabaseAdmin();

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("reports")
        .select("id, title, report_json, created_at")
        .eq("id", id)
        .maybeSingle();

      if (error) {
        throw new ReportStorageUnavailableError(
          "The report database could not be reached. Please try again later.",
          { cause: error }
        );
      }

      if (!data) {
        return null;
      }

      return {
        id: data.id as string,
        title: data.title as string,
        createdAt: data.created_at as string,
        report: data.report_json as OptimizationReport,
      };
    } catch (error) {
      if (error instanceof ReportStorageUnavailableError) {
        throw error;
      }

      throw new ReportStorageUnavailableError(
        "The report database could not be reached. Please try again later.",
        { cause: error }
      );
    }
  }

  // Local demo storage is only available in development and automated tests.
  const store = await readLocalStore();
  const entry = store[id];

  if (!entry) {
    return null;
  }

  return {
    id: entry.id,
    title: entry.title,
    createdAt: entry.createdAt,
    report: entry.report,
  };
}
