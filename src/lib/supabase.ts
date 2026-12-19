import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { createHash } from "crypto";
import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";
import { OptimizationReport, PublicReportRecord, WorkloadLineInput } from "@/types/optimizer";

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
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function hashIp(ip: string): string {
  return createHash("sha256").update(`tokenwise:${ip}`).digest("hex").slice(0, 16);
}

async function readLocalStore(): Promise<Record<string, StoredReportEntry>> {
  try {
    const raw = await readFile(LOCAL_STORE_FILE, "utf8");
    return JSON.parse(raw) as Record<string, StoredReportEntry>;
  } catch {
    return {};
  }
}

async function writeLocalStore(data: Record<string, StoredReportEntry>): Promise<void> {
  await mkdir(LOCAL_STORE_DIR, { recursive: true });
  await writeFile(LOCAL_STORE_FILE, JSON.stringify(data, null, 2), "utf8");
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
    const { error: reportErr } = await supabase.from("reports").insert({
      id: params.id,
      title: params.title,
      workload_lines: params.workloadLines,
      report_json: params.report,
      current_monthly_cost: params.report.currentMonthlyCost,
      monthly_list_savings: params.report.monthlyListSavings,
      savings_band: params.report.savingsBand,
    });

    if (reportErr) {
      throw new Error(`Failed to save report to Supabase: ${reportErr.message}`);
    }

    const { error: leadErr } = await supabase.from("leads").insert({
      report_id: params.id,
      email: params.lead.email.toLowerCase(),
      company_name: params.lead.companyName || null,
      role: params.lead.role || null,
      monthly_spend_band: params.lead.monthlySpendBand || null,
      intent: params.lead.intent,
      ip_hash: ipHash,
    });

    if (leadErr) {
      throw new Error(`Failed to save lead to Supabase: ${leadErr.message}`);
    }

    return { savedTo: "supabase" };
  }

  // Graceful local file fallback when Supabase env vars are not set (dev/demo/CI)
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
 * PRIVACY GUARANTEE: Email, company name, role, and IP hash are NEVER returned!
 */
export async function getPublicReportById(id: string): Promise<PublicReportRecord | null> {
  if (!/^[a-z0-9]{6,20}$/i.test(id)) return null;

  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from("reports")
      .select("id, title, report_json, created_at")
      .eq("id", id)
      .maybeSingle();

    if (error || !data) return null;
    return {
      id: data.id as string,
      title: data.title as string,
      createdAt: data.created_at as string,
      report: data.report_json as OptimizationReport,
    };
  }

  const store = await readLocalStore();
  const entry = store[id];
  if (!entry) return null;
  return {
    id: entry.id,
    title: entry.title,
    createdAt: entry.createdAt,
    report: entry.report,
  };
}
