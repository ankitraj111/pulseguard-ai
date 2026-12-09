"use client";

import React, { useMemo } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Activity, Cpu, Database, ShieldAlert, TrendingDown } from "lucide-react";
import { DecisionType, ScoreResponse, TelemetrySummary } from "@/lib/types";

interface TelemetryPanelProps {
  telemetry: TelemetrySummary | null;
  history: ScoreResponse[];
}

const DECISION_COLORS: Record<DecisionType, { bar: string; text: string }> = {
  ALLOW: { bar: "bg-emerald-500", text: "text-emerald-300" },
  MONITOR: { bar: "bg-amber-400", text: "text-amber-300" },
  STEP_UP_MFA: { bar: "bg-orange-500", text: "text-orange-300" },
  FREEZE_AND_ESCALATE: { bar: "bg-rose-500", text: "text-rose-300" },
};

export function TelemetryPanel({ telemetry, history }: TelemetryPanelProps) {
  const chartData = [...history]
    .slice(0, 20)
    .reverse()
    .map((item, idx) => ({
      idx: `#${idx + 1}`,
      mlMs: Number(item.latency_ms.ml_shap_ms.toFixed(2)),
      risk: item.risk_score,
    }));

  const decisionMix = useMemo(() => {
    const counts: Record<DecisionType, number> = {
      ALLOW: 0,
      MONITOR: 0,
      STEP_UP_MFA: 0,
      FREEZE_AND_ESCALATE: 0,
    };
    for (const item of history) {
      counts[item.decision] = (counts[item.decision] || 0) + 1;
    }
    const total = Math.max(1, history.length);
    return (Object.keys(counts) as DecisionType[]).map((key) => ({
      key,
      count: counts[key],
      pct: (counts[key] / total) * 100,
    }));
  }, [history]);

  const estimatedTokensSaved = (telemetry?.copilot_bypassed ?? 0) * 650;

  const stats = [
    {
      label: "p95 ML+SHAP Latency",
      value: telemetry ? `${telemetry.p95_ml_latency_ms.toFixed(2)} ms` : "—",
      sub: telemetry
        ? `p50: ${telemetry.p50_ml_latency_ms.toFixed(2)} ms · SLA < 15ms`
        : "Target < 15.0 ms",
      icon: Cpu,
      accent: "text-cyan-400",
      border: "border-cyan-500/20",
    },
    {
      label: "Total Events Scored",
      value: telemetry ? telemetry.total_requests.toLocaleString() : "0",
      sub: telemetry ? `Mean Risk: ${telemetry.avg_risk_score.toFixed(1)}/100` : "Awaiting traffic",
      icon: Activity,
      accent: "text-indigo-400",
      border: "border-indigo-500/20",
    },
    {
      label: "High-Risk Catch Rate",
      value: telemetry ? `${telemetry.high_risk_catch_rate.toFixed(1)}%` : "0.0%",
      sub: telemetry ? `${telemetry.high_risk_count} flagged (>=75)` : "Threshold >= 75",
      icon: ShieldAlert,
      accent: "text-rose-400",
      border: "border-rose-500/20",
    },
    {
      label: "Gatekeeper Savings",
      value: telemetry ? `${telemetry.gatekeeper_savings_pct.toFixed(1)}%` : "0.0%",
      sub: telemetry
        ? `~${estimatedTokensSaved.toLocaleString()} LLM tokens saved`
        : "Cost-aware routing",
      icon: TrendingDown,
      accent: "text-emerald-400",
      border: "border-emerald-500/20",
    },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <div key={s.label} className={`soc-card ${s.border} p-4 flex flex-col justify-between`}>
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>{s.label}</span>
                <Icon className={`w-4 h-4 ${s.accent}`} />
              </div>
              <div className="text-2xl font-bold text-slate-50 mt-2 font-mono tabular-nums">
                {s.value}
              </div>
              <div className="text-[11px] font-mono text-slate-400 mt-1">{s.sub}</div>
            </div>
          );
        })}
      </div>

      {/* Decision Mix Bar */}
      {history.length > 0 && (
        <div className="soc-card p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold uppercase tracking-wider text-slate-300 text-[11px]">
              Recent Decision Distribution (n={history.length})
            </span>
            <div className="flex flex-wrap items-center gap-3 font-mono text-[11px]">
              {decisionMix.map((d) => (
                <span key={d.key} className={DECISION_COLORS[d.key].text}>
                  {d.key}: {d.count}
                </span>
              ))}
            </div>
          </div>
          <div className="h-2.5 w-full rounded-full bg-slate-800 overflow-hidden flex">
            {decisionMix.map((d) =>
              d.count > 0 ? (
                <div
                  key={d.key}
                  className={`${DECISION_COLORS[d.key].bar} h-full transition-all duration-300`}
                  style={{ width: `${d.pct}%` }}
                  title={`${d.key}: ${d.count} (${d.pct.toFixed(1)}%)`}
                />
              ) : null
            )}
          </div>
        </div>
      )}

      <div className="soc-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-cyan-400" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
              Live Telemetry Stream — ML+SHAP Latency (ms) vs Risk Score
            </h3>
          </div>
          <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-md bg-slate-950 border border-slate-800 text-slate-300">
            Feature Store: {telemetry?.feature_store_backend || "connecting..."}
          </span>
        </div>

        <div className="h-48 w-full">
          {chartData.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-slate-500">
              Fire a simulated event or enable Live Stream to populate telemetry charts.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 14, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="riskGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#F43F5E" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#F43F5E" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="latGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#06B6D4" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#06B6D4" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="idx" tick={{ fill: "#94A3B8", fontSize: 11 }} stroke="#334155" />
                <YAxis
                  yAxisId="left"
                  domain={[0, 100]}
                  tick={{ fill: "#94A3B8", fontSize: 11 }}
                  stroke="#334155"
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tick={{ fill: "#06B6D4", fontSize: 11 }}
                  stroke="#334155"
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0F172A",
                    borderColor: "#334155",
                    borderRadius: "10px",
                    fontSize: "12px",
                    color: "#F8FAFC",
                  }}
                  itemStyle={{ color: "#F8FAFC" }}
                  labelStyle={{ color: "#94A3B8", fontWeight: 600 }}
                />
                <Area
                  yAxisId="left"
                  type="monotone"
                  dataKey="risk"
                  name="Risk Score"
                  stroke="#F43F5E"
                  fill="url(#riskGrad)"
                  strokeWidth={2}
                  isAnimationActive={false}
                />
                <Area
                  yAxisId="right"
                  type="monotone"
                  dataKey="mlMs"
                  name="ML+SHAP (ms)"
                  stroke="#06B6D4"
                  fill="url(#latGrad)"
                  strokeWidth={2}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
}
