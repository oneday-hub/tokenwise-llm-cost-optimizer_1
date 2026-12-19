import { NextResponse } from "next/server";
import { getPublicReportById } from "@/lib/supabase";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const record = await getPublicReportById(id);

  if (!record) {
    return NextResponse.json({ ok: false, message: "Report not found." }, { status: 404 });
  }

  // Only public fields returned (email, company name, role, ipHash never leave server)
  return NextResponse.json({
    ok: true,
    report: record,
  });
}
