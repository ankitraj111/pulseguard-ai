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
}

export function ShapDriversChart({ factors }: ShapDriversChartProps) {
  const chartData = factors.map((f) => ({
    name: f.label.replace("Transaction ", "").replace(" (USD)", ""),
    shap: Number(f.shap_value.toFixed(3)),
    direction: f.direction,
    rawLabel: f.label,
  }));

  return (
    <div className="soc-card p-5 flex flex-col justify-between">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-sky-400" />
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
            Top-3 SHAP Explainability Drivers
          </h3>
        </div>
        <span className="text-[11px] font-mono text-slate-400">TreeExplainer (log-odds)</span>
      </div>

      <div className="h-40 w-full mb-3">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} layout="vertical" margin={{ top: 4, right: 18, left: 6, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" horizontal={false} />
            <XAxis type="number" tick={{ fill: "#94A3B8", fontSize: 11 }} stroke="#334155" />
            <YAxis
              type="category"
              dataKey="name"
              width={140}
              tick={{ fill: "#CBD5E1", fontSize: 11 }}
              stroke="#334155"
            />
            <ReferenceLine x={0} stroke="#475569" strokeWidth={1.5} />
            <Tooltip
              cursor={{ fill: "rgba(56, 189, 248, 0.08)" }}
              contentStyle={{
                backgroundColor: "#0F172A",
                borderColor: "#334155",
                borderRadius: "10px",
                fontSize: "12px",
                color: "#F8FAFC",
              }}
              itemStyle={{ color: "#F8FAFC" }}
              labelStyle={{ color: "#94A3B8", marginBottom: "2px", fontWeight: 600 }}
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
                  <ArrowUpRight className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                ) : (
                  <ArrowDownRight className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                )}
                <span className="text-slate-200 leading-snug">{factor.description}</span>
              </div>
              <span
                className={`font-mono text-[11px] px-2 py-0.5 rounded border shrink-0 tabular-nums ${
                  isUp
                    ? "bg-rose-500/10 border-rose-500/25 text-rose-300"
                    : "bg-emerald-500/10 border-emerald-500/25 text-emerald-300"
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
