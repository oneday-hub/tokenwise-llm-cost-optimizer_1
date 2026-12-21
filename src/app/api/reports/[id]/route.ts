import { NextResponse } from "next/server";
import { getPublicReportById } from "@/lib/supabase";
import { ReportStorageUnavailableError } from "@/lib/report-storage";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  try {
    const record = await getPublicReportById(id);

    if (!record) {
      return NextResponse.json({ ok: false, message: "Report not found." }, { status: 404 });
    }

    // Only public fields returned (email, company name, role, ipHash never leave server).
    return NextResponse.json({
      ok: true,
      report: record,
    });
  } catch (error) {
    if (error instanceof ReportStorageUnavailableError) {
      return NextResponse.json(
        {
          ok: false,
          code: "REPORT_STORAGE_UNAVAILABLE",
          message: "Report storage is temporarily unavailable. Please try again later.",
        },
        { status: 503 }
      );
    }

    console.error("Unexpected error while loading a public report.", error);
    return NextResponse.json(
      { ok: false, code: "REPORT_LOAD_FAILED", message: "Could not load this report. Please try again later." },
      { status: 500 }
    );
  }
}
