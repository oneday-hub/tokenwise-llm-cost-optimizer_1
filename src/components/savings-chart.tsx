"use client";

import * as React from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
  CartesianGrid,
} from "recharts";
import { OptimizationReport } from "@/types/optimizer";
import { formatCurrency } from "@/lib/utils";

interface SavingsChartProps {
  report: OptimizationReport;
  includeMeterline: boolean;
}

interface ChartPoint {
  name: string;
  savings: number;
  fill: string;
  detail: string;
}

export function SavingsChart({ report, includeMeterline }: SavingsChartProps) {
  const data = React.useMemo<ChartPoint[]>(() => {
    const items: ChartPoint[] = [
      {
        name: "Model right-sizing",
        savings: report.leverTotals.downgrade,
        fill: "#059669",
        detail: "Cheapest model meeting your quality floor",
      },
      {
        name: "Smart routing",
        savings: report.leverTotals.routing,
        fill: "#0ea5e9",
        detail: "Easy traffic routed to fast small model",
      },
      {
        name: "Prompt caching",
        savings: report.leverTotals.caching,
        fill: "#6366f1",
        detail: "Repeated prefix cached on target model",
      },
      {
        name: "Batch API (24h)",
        savings: report.leverTotals.batch,
        fill: "#8b5cf6",
        detail: "Async traffic moved to Batch endpoint",
      },
    ];

    if (includeMeterline) {
      items.push({
        name: "Meterline (-20%)",
        savings: report.leverTotals.committed,
        fill: "#0f172a",
        detail: "Assumed flat 20% committed capacity discount",
      });
    }

    return items;
  }, [report.leverTotals, includeMeterline]);

  const waterfallData = React.useMemo(() => {
    const afterDowngrade = Math.max(0, report.currentMonthlyCost - report.leverTotals.downgrade);
    const afterRouting = Math.max(0, afterDowngrade - report.leverTotals.routing);
    const afterCaching = Math.max(0, afterRouting - report.leverTotals.caching);
    const afterBatch = report.optimizedListMonthlyCost;

    const bars = [
      { name: "Current", cost: report.currentMonthlyCost, fill: "#64748b" },
      { name: "After model", cost: afterDowngrade, fill: "#059669" },
      { name: "After route", cost: afterRouting, fill: "#0ea5e9" },
      { name: "After cache", cost: afterCaching, fill: "#6366f1" },
      { name: "After batch", cost: afterBatch, fill: "#8b5cf6" },
    ];

    if (includeMeterline) {
      bars.push({
        name: "With Meterline",
        cost: report.optimizedWithMeterlineMonthlyCost,
        fill: "#0f172a",
      });
    }

    return bars;
  }, [report, includeMeterline]);

  const maxSavings = Math.max(...data.map((d) => d.savings), 1);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Monthly savings contribution by lever */}
      <div className="rounded-xl border border-border bg-white p-5">
        <div className="mb-4">
          <h3 className="text-sm font-semibold text-foreground">
            Monthly savings by lever
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Each lever is measured strictly on remaining spend after the previous lever—zero double-counting.
          </p>
        </div>

        <div className="h-[250px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              layout="vertical"
              margin={{ top: 4, right: 20, left: 8, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
              <XAxis
                type="number"
                domain={[0, Math.ceil(maxSavings * 1.15)]}
                tickFormatter={(v) => formatCurrency(Number(v), { compact: true })}
                tick={{ fontSize: 11, fill: "#64748b" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="name"
                width={118}
                tick={{ fontSize: 12, fill: "#0f172a", fontWeight: 500 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: "#f8fafc" }}
                formatter={(value) => [formatCurrency(Number(value)) + "/mo", "Savings"]}
                contentStyle={{
                  backgroundColor: "#0f172a",
                  border: "none",
                  borderRadius: "8px",
                  color: "#f8fafc",
                  fontSize: "12px",
                  padding: "8px 12px",
                }}
                labelStyle={{ color: "#94a3b8", marginBottom: "2px", fontWeight: 600 }}
                itemStyle={{ color: "#34d399", fontWeight: 600 }}
              />
              <Bar dataKey="savings" radius={[0, 6, 6, 0]} maxBarSize={28}>
                {data.map((entry) => (
                  <Cell key={entry.name} fill={entry.fill} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Monthly spend step-down */}
      <div className="rounded-xl border border-border bg-white p-5">
        <div className="mb-4">
          <h3 className="text-sm font-semibold text-foreground">
            Monthly spend step-down
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Running bill as each optimization lever is applied sequentially.
          </p>
        </div>

        <div className="h-[250px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={waterfallData}
              margin={{ top: 8, right: 12, left: 0, bottom: 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 11, fill: "#475569", fontWeight: 500 }}
                axisLine={false}
                tickLine={false}
                interval={0}
                angle={-15}
                textAnchor="end"
                height={46}
              />
              <YAxis
                tickFormatter={(v) => formatCurrency(Number(v), { compact: true })}
                tick={{ fontSize: 11, fill: "#64748b" }}
                axisLine={false}
                tickLine={false}
                width={58}
              />
              <Tooltip
                cursor={{ fill: "#f8fafc" }}
                formatter={(value) => [formatCurrency(Number(value)) + "/mo", "Monthly bill"]}
                contentStyle={{
                  backgroundColor: "#0f172a",
                  border: "none",
                  borderRadius: "8px",
                  color: "#f8fafc",
                  fontSize: "12px",
                  padding: "8px 12px",
                }}
                labelStyle={{ color: "#94a3b8", marginBottom: "2px", fontWeight: 600 }}
                itemStyle={{ color: "#f8fafc", fontWeight: 600 }}
              />
              <Bar dataKey="cost" radius={[6, 6, 0, 0]} maxBarSize={42}>
                {waterfallData.map((entry) => (
                  <Cell key={entry.name} fill={entry.fill} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
