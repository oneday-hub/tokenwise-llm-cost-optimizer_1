import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ReportView } from "@/components/report-view";
import { getPublicReportById } from "@/lib/supabase";
import { ReportStorageUnavailableError } from "@/lib/report-storage";
import { formatCurrency, getBaseUrl } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata(context: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await context.params;
  let record: Awaited<ReturnType<typeof getPublicReportById>>;

  try {
    record = await getPublicReportById(id);
  } catch (error) {
    if (error instanceof ReportStorageUnavailableError) {
      return {
        title: "Report temporarily unavailable",
        description: "TokenWise could not reach report storage. Please try again later.",
      };
    }
    throw error;
  }

  if (!record) {
    return { title: "Report not found" };
  }

  const annualSavings = formatCurrency(record.report.annualListSavings);
  const pct = record.report.savingsPercentList;
  const baseUrl = getBaseUrl();
  const shareUrl = `${baseUrl}/report/${id}`;
  const title =
    record.report.savingsBand === "minimal"
      ? `Already lean: ${record.title}`
      : `Save ${annualSavings}/yr (${pct}% off) — ${record.title}`;
  const description = `Current spend: ${formatCurrency(record.report.currentMonthlyCost)}/mo → Optimised: ${formatCurrency(record.report.optimizedListMonthlyCost)}/mo. Calculated deterministically on TokenWise (email & company stripped).`;

  return {
    title,
    description,
    alternates: { canonical: shareUrl },
    openGraph: {
      type: "article",
      url: shareUrl,
      title,
      description,
      siteName: "TokenWise by Meterline",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default async function PublicReportPage(context: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await context.params;
  const record = await getPublicReportById(id);

  if (!record) {
    notFound();
  }

  const shareUrl = `${getBaseUrl()}/report/${id}`;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
      <ReportView
        report={record.report}
        title={record.title}
        shareUrl={shareUrl}
        isPublicReport
        createdAt={record.createdAt}
      />
    </div>
  );
}
