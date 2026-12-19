import { ExternalLink, CheckCircle2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ModelComparisonOption } from "@/types/optimizer";
import { formatCurrency } from "@/lib/utils";
import { formatPricePerMillion } from "@/lib/pricing";

interface ModelComparisonTableProps {
  options: ModelComparisonOption[];
}

export function ModelComparisonTable({ options }: ModelComparisonTableProps) {
  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full min-w-[600px] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-border bg-slate-50/90 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <th className="px-4 py-2.5">Top model options</th>
            <th className="px-4 py-2.5">Quality tier</th>
            <th className="px-4 py-2.5 text-right">Base list / mo</th>
            <th className="px-4 py-2.5 text-right">vs current</th>
            <th className="px-4 py-2.5">Trade-off & notes</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border bg-white">
          {options.map((opt) => (
            <tr
              key={opt.model.id}
              className={opt.isRecommended ? "bg-emerald-50/40" : "hover:bg-slate-50/60"}
            >
              <td className="px-4 py-3 align-top">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-foreground">{opt.model.name}</span>
                  {opt.isRecommended && (
                    <Badge variant="savings" className="text-[10px] py-0 px-1.5">
                      <CheckCircle2 className="h-2.5 w-2.5" aria-hidden="true" />
                      Best pick
                    </Badge>
                  )}
                  {opt.isCurrent && !opt.isRecommended && (
                    <Badge variant="secondary" className="text-[10px] py-0 px-1.5">
                      Current
                    </Badge>
                  )}
                </div>
                <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-500 font-mono">
                  <span>{opt.model.providerLabel}</span>
                  <span>·</span>
                  <span>
                    {formatPricePerMillion(opt.model.inputPer1M)} / {formatPricePerMillion(opt.model.outputPer1M)} per 1M
                  </span>
                  <a
                    href={opt.model.pricingUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-0.5 text-indigo-600 hover:underline font-sans"
                  >
                    source
                    <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                  </a>
                </div>
              </td>
              <td className="px-4 py-3 align-top">
                <Badge
                  variant={
                    opt.qualityRank === 3
                      ? "default"
                      : opt.qualityRank === 2
                        ? "accent"
                        : "secondary"
                  }
                  className="text-[11px]"
                >
                  {opt.qualityLabel}
                </Badge>
              </td>
              <td className="px-4 py-3 text-right align-top font-mono font-semibold text-foreground tabular-nums">
                {formatCurrency(opt.estimatedMonthlyCost)}
              </td>
              <td className="px-4 py-3 text-right align-top font-mono tabular-nums">
                {opt.savingsVsCurrent > 0.01 ? (
                  <span className="font-semibold text-emerald-700">
                    -{formatCurrency(opt.savingsVsCurrent)} ({opt.savingsPercent}%)
                  </span>
                ) : opt.savingsVsCurrent < -0.01 ? (
                  <span className="text-slate-500">
                    +{formatCurrency(Math.abs(opt.savingsVsCurrent))}
                  </span>
                ) : (
                  <span className="text-slate-500">Baseline</span>
                )}
              </td>
              <td className="px-4 py-3 align-top text-xs text-slate-600 leading-relaxed max-w-[260px]">
                {opt.tradeoff}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
