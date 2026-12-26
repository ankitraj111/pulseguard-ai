"use client";

import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { TopRiskFactor } from "@/lib/types";

interface ShapDriversChartProps {
  factors: TopRiskFactor[];
  isDark: boolean;
}

export function ShapDriversChart({ factors, isDark }: ShapDriversChartProps) {
  const chartData = factors.map((f) => ({
    name: f.label.replace("Transaction ", "").replace(" (USD)", ""),
    shap: Number(f.shap_value.toFixed(3)),
    direction: f.direction,
  }));

  const gridStroke = isDark ? "#27272A" : "#E2E8F0";
  const axisColor = isDark ? "#3F3F46" : "#CBD5E1";
  const tickFill = isDark ? "#D4D4D8" : "#334155";
  const xTickFill = isDark ? "#A1A1AA" : "#64748B";

  return (
    <div className="soc-card p-5 flex flex-col justify-between">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h3 className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
            SHAP Feature Attribution (Top 3 Drivers)
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-zinc-400">
            Marginal log-odds impact per prediction via TreeExplainer
          </p>
        </div>
        <span className="text-[11px] font-mono text-slate-400 dark:text-zinc-500">
          log-odds
        </span>
      </div>

      <div className="h-36 w-full mb-3">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} layout="vertical" margin={{ top: 2, right: 16, left: 4, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} horizontal={false} />
            <XAxis type="number" tick={{ fill: xTickFill, fontSize: 11 }} stroke={axisColor} />
            <YAxis
              type="category"
              dataKey="name"
              width={142}
              tick={{ fill: tickFill, fontSize: 11 }}
              stroke={axisColor}
            />
            <ReferenceLine x={0} stroke={isDark ? "#52525B" : "#94A3B8"} strokeWidth={1.2} />
            <Tooltip
              cursor={{ fill: isDark ? "rgba(255,255,255,0.04)" : "rgba(15,23,42,0.04)" }}
              contentStyle={{
                backgroundColor: isDark ? "#18181B" : "#FFFFFF",
                borderColor: isDark ? "#27272A" : "#E2E8F0",
                borderRadius: "8px",
                fontSize: "12px",
                color: isDark ? "#FAFAFA" : "#0F172A",
                boxShadow: "0 8px 24px rgba(15, 23, 42, 0.12)",
              }}
              itemStyle={{ color: isDark ? "#FAFAFA" : "#0F172A" }}
              labelStyle={{
                color: isDark ? "#A1A1AA" : "#64748B",
                marginBottom: "2px",
                fontWeight: 600,
              }}
              formatter={(value: number) => [
                `${value > 0 ? "+" : ""}${value} log-odds`,
                "Impact",
              ]}
            />
            <Bar dataKey="shap" radius={[3, 3, 3, 3]} barSize={16} isAnimationActive={false}>
              {chartData.map((entry, idx) => (
                <Cell
                  key={`cell-${idx}`}
                  fill={entry.direction === "risk_up" ? "#EF4444" : "#10B981"}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="divide-y divide-slate-100 dark:divide-zinc-800 border-t border-slate-100 dark:border-zinc-800">
        {factors.map((factor, idx) => {
          const isUp = factor.direction === "risk_up";
          return (
            <div
              key={`${factor.feature}-${idx}`}
              className="py-2.5 flex items-center justify-between gap-3 text-xs"
            >
              <div className="flex items-center gap-2 min-w-0">
                {isUp ? (
                  <ArrowUpRight className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                ) : (
                  <ArrowDownRight className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                )}
                <span className="text-slate-700 dark:text-zinc-300 truncate">
                  {factor.description}
                </span>
              </div>
              <span
                className={`font-mono text-[11px] font-medium shrink-0 tabular-nums ${
                  isUp
                    ? "text-rose-600 dark:text-rose-400"
                    : "text-emerald-600 dark:text-emerald-400"
                }`}
              >
                {factor.shap_value >= 0 ? "+" : ""}
                {factor.shap_value.toFixed(2)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
