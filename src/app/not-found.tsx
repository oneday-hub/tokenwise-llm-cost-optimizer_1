import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center justify-center px-4 py-24 text-center space-y-4">
      <div className="font-mono text-sm font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
        404 · Not found
      </div>
      <h1 className="text-3xl font-bold tracking-tight text-foreground">
        We couldn&apos;t find that report
      </h1>
      <p className="text-sm text-slate-600 leading-relaxed">
        The report link may be invalid or expired. Run a fresh, free LLM cost audit in under a minute—no login required.
      </p>
      <Button asChild variant="default">
        <Link href="/">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to TokenWise
        </Link>
      </Button>
    </div>
  );
}
