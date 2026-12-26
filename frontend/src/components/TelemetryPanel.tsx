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
import { DecisionType, ScoreResponse, TelemetrySummary } from "@/lib/types";

interface TelemetryKpiStripProps {
  telemetry: TelemetrySummary | null;
}

export function TelemetryKpiStrip({ telemetry }: TelemetryKpiStripProps) {
  const estimatedTokensSaved = (telemetry?.copilot_bypassed ?? 0) * 650;

  const stats = [
    {
      label: "p95 Inference Latency",
      value: telemetry ? `${telemetry.p95_ml_latency_ms.toFixed(2)} ms` : "—",
      sub: telemetry ? `p50 ${telemetry.p50_ml_latency_ms.toFixed(2)} ms · Target <15ms` : "Target <15ms",
    },
    {
      label: "Events Evaluated",
      value: telemetry ? telemetry.total_requests.toLocaleString() : "0",
      sub: telemetry ? `Avg score ${telemetry.avg_risk_score.toFixed(1)} / 100` : "No events yet",
    },
    {
      label: "High-Risk Catch Rate",
      value: telemetry ? `${telemetry.high_risk_catch_rate.toFixed(1)}%` : "0.0%",
      sub: telemetry ? `${telemetry.high_risk_count} escalated (>=75)` : "Threshold >= 75",
    },
    {
      label: "Gatekeeper Savings",
      value: telemetry ? `${telemetry.gatekeeper_savings_pct.toFixed(1)}%` : "0.0%",
      sub: telemetry
        ? `~${estimatedTokensSaved.toLocaleString()} LLM tokens saved`
        : "Cost-aware routing",
    },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {stats.map((s) => (
        <div key={s.label} className="soc-card px-4 py-3.5">
          <div className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
            {s.label}
          </div>
          <div className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-zinc-50 mt-1 font-mono tabular-nums">
            {s.value}
          </div>
          <div className="text-[11px] text-slate-400 dark:text-zinc-500 mt-1 font-mono">
            {s.sub}
          </div>
        </div>
      ))}
    </div>
  );
}

interface TelemetryPanelProps {
  telemetry: TelemetrySummary | null;
  history: ScoreResponse[];
  isDark: boolean;
}

const DECISION_COLORS: Record<DecisionType, { bar: string; text: string }> = {
  ALLOW: { bar: "bg-emerald-500", text: "text-emerald-700 dark:text-emerald-400" },
  MONITOR: { bar: "bg-amber-400", text: "text-amber-700 dark:text-amber-400" },
  STEP_UP_MFA: { bar: "bg-orange-500", text: "text-orange-700 dark:text-orange-400" },
  FREEZE_AND_ESCALATE: { bar: "bg-rose-500", text: "text-rose-700 dark:text-rose-400" },
};

export function TelemetryPanel({ telemetry, history, isDark }: TelemetryPanelProps) {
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

  const gridStroke = isDark ? "#27272A" : "#E2E8F0";
  const axisColor = isDark ? "#3F3F46" : "#CBD5E1";
  const tickFill = isDark ? "#A1A1AA" : "#64748B";
  const latColor = isDark ? "#818CF8" : "#4F46E5";

  return (
    <div className="space-y-4">
      {history.length > 0 && (
        <div className="soc-card p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-slate-700 dark:text-zinc-300">
              Decision Mix (Last {history.length} Events)
            </span>
            <div className="flex flex-wrap items-center gap-3 font-mono text-[11px]">
              {decisionMix.map((d) => (
                <span key={d.key} className={DECISION_COLORS[d.key].text}>
                  {d.key}: {d.count}
                </span>
              ))}
            </div>
          </div>
          <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden flex">
            {decisionMix.map((d) =>
              d.count > 0 ? (
                <div
                  key={d.key}
                  className={`${DECISION_COLORS[d.key].bar} h-full transition-all duration-300`}
                  style={{ width: `${d.pct}%` }}
                />
              ) : null
            )}
          </div>
        </div>
      )}

      <div className="soc-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h3 className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
              Latency &amp; Risk Score Trend
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-zinc-400">
              Real-time ML+SHAP response time (ms) vs risk severity
            </p>
          </div>
          <span className="text-[11px] font-mono text-slate-400 dark:text-zinc-500">
            Store: {telemetry?.feature_store_backend || "connecting"}
          </span>
        </div>

        <div className="h-44 w-full">
          {chartData.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-slate-400 dark:text-zinc-500">
              Evaluate an event above to populate live telemetry trends.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 14, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="riskGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#EF4444" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#EF4444" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="latGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={latColor} stopOpacity={0.2} />
                    <stop offset="95%" stopColor={latColor} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis dataKey="idx" tick={{ fill: tickFill, fontSize: 11 }} stroke={axisColor} />
                <YAxis
                  yAxisId="left"
                  domain={[0, 100]}
                  tick={{ fill: tickFill, fontSize: 11 }}
                  stroke={axisColor}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tick={{ fill: latColor, fontSize: 11 }}
                  stroke={axisColor}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? "#18181B" : "#FFFFFF",
                    borderColor: isDark ? "#27272A" : "#E2E8F0",
                    borderRadius: "8px",
                    fontSize: "12px",
                    color: isDark ? "#FAFAFA" : "#0F172A",
                    boxShadow: "0 8px 24px rgba(15, 23, 42, 0.12)",
                  }}
                  itemStyle={{ color: isDark ? "#FAFAFA" : "#0F172A" }}
                  labelStyle={{ color: isDark ? "#A1A1AA" : "#64748B", fontWeight: 600 }}
                />
                <Area
                  yAxisId="left"
                  type="monotone"
                  dataKey="risk"
                  name="Risk Score"
                  stroke="#EF4444"
                  fill="url(#riskGrad)"
                  strokeWidth={1.8}
                  isAnimationActive={false}
                />
                <Area
                  yAxisId="right"
                  type="monotone"
                  dataKey="mlMs"
                  name="ML+SHAP (ms)"
                  stroke={latColor}
                  fill="url(#latGrad)"
                  strokeWidth={1.8}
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
