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
import { ArrowDownRight, ArrowUpRight, Sparkles } from "lucide-react";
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
    rawLabel: f.label,
  }));

  const gridStroke = isDark ? "#1E293B" : "#E2E8F0";
  const axisColor = isDark ? "#334155" : "#CBD5E1";
  const tickFill = isDark ? "#CBD5E1" : "#334155";
  const xTickFill = isDark ? "#94A3B8" : "#64748B";

  return (
    <div className="soc-card p-5 flex flex-col justify-between">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-sky-600 dark:text-cyan-400" />
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-800 dark:text-slate-200">
            Top-3 SHAP Explainability Drivers
          </h3>
        </div>
        <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
          TreeExplainer (log-odds)
        </span>
      </div>

      <div className="h-40 w-full mb-3">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} layout="vertical" margin={{ top: 4, right: 18, left: 6, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} horizontal={false} />
            <XAxis type="number" tick={{ fill: xTickFill, fontSize: 11 }} stroke={axisColor} />
            <YAxis
              type="category"
              dataKey="name"
              width={140}
              tick={{ fill: tickFill, fontSize: 11 }}
              stroke={axisColor}
            />
            <ReferenceLine x={0} stroke={isDark ? "#475569" : "#94A3B8"} strokeWidth={1.5} />
            <Tooltip
              cursor={{ fill: isDark ? "rgba(56, 189, 248, 0.08)" : "rgba(14, 165, 233, 0.08)" }}
              contentStyle={{
                backgroundColor: isDark ? "#0F172A" : "#FFFFFF",
                borderColor: isDark ? "#334155" : "#E2E8F0",
                borderRadius: "10px",
                fontSize: "12px",
                color: isDark ? "#F8FAFC" : "#0F172A",
                boxShadow: "0 10px 25px rgba(15, 23, 42, 0.15)",
              }}
              itemStyle={{ color: isDark ? "#F8FAFC" : "#0F172A" }}
              labelStyle={{
                color: isDark ? "#94A3B8" : "#64748B",
                marginBottom: "2px",
                fontWeight: 600,
              }}
              formatter={(value: number) => [
                `${value > 0 ? "+" : ""}${value} log-odds`,
                "SHAP Impact",
              ]}
            />
            <Bar dataKey="shap" radius={[4, 4, 4, 4]} barSize={18} isAnimationActive={false}>
              {chartData.map((entry, idx) => (
                <Cell
                  key={`cell-${idx}`}
                  fill={entry.direction === "risk_up" ? "#F43F5E" : "#10B981"}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="space-y-2">
        {factors.map((factor, idx) => {
          const isUp = factor.direction === "risk_up";
          return (
            <div
              key={`${factor.feature}-${idx}`}
              className="soc-card-inner flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                {isUp ? (
                  <ArrowUpRight className="w-4 h-4 text-rose-500 dark:text-rose-400 shrink-0 mt-0.5" />
                ) : (
                  <ArrowDownRight className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                )}
                <span className="text-slate-700 dark:text-slate-200 leading-snug">
                  {factor.description}
                </span>
              </div>
              <span
                className={`font-mono text-[11px] px-2 py-0.5 rounded border shrink-0 tabular-nums ${
                  isUp
                    ? "bg-rose-50 border-rose-200 text-rose-700 dark:bg-rose-500/10 dark:border-rose-500/25 dark:text-rose-300"
                    : "bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-500/10 dark:border-emerald-500/25 dark:text-emerald-300"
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
