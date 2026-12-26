"use client";

import React from "react";
import { CheckCircle2, ShieldAlert, ShieldCheck } from "lucide-react";
import { DecisionType, RiskTier } from "@/lib/types";

interface RiskGaugeProps {
  score: number;
  probability: number;
  tier: RiskTier;
  decision: DecisionType;
  mlLatencyMs: number;
  isDark: boolean;
}

const TIER_STYLES: Record<
  RiskTier,
  { stroke: string; badge: string; dot: string; label: string }
> = {
  LOW: {
    stroke: "#10B981",
    badge:
      "bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/25",
    dot: "bg-emerald-500",
    label: "Low Risk",
  },
  MODERATE: {
    stroke: "#F59E0B",
    badge:
      "bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/25",
    dot: "bg-amber-500",
    label: "Moderate",
  },
  HIGH: {
    stroke: "#F97316",
    badge:
      "bg-orange-50 text-orange-700 border-orange-200/80 dark:bg-orange-500/10 dark:text-orange-400 dark:border-orange-500/25",
    dot: "bg-orange-500",
    label: "High Risk",
  },
  CRITICAL: {
    stroke: "#EF4444",
    badge:
      "bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/25",
    dot: "bg-rose-500",
    label: "Critical",
  },
};

const DECISION_LABELS: Record<DecisionType, string> = {
  ALLOW: "Approved",
  MONITOR: "Monitor Session",
  STEP_UP_MFA: "Step-Up MFA",
  FREEZE_AND_ESCALATE: "Freeze & Escalate",
};

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180.0;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? "0" : "1";
  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArcFlag} 0 ${end.x} ${end.y}`;
}

export function RiskGauge({
  score,
  probability,
  tier,
  decision,
  mlLatencyMs,
  isDark,
}: RiskGaugeProps) {
  const clamped = Math.max(0, Math.min(100, score));
  const style = TIER_STYLES[tier];
  const slaPass = mlLatencyMs < 15.0;

  const startDeg = -110;
  const totalSweep = 220;
  const endDeg = startDeg + totalSweep;
  const valueDeg = startDeg + (clamped / 100) * totalSweep;
  const thresholdDeg = startDeg + 0.75 * totalSweep;

  const cx = 120;
  const cy = 102;
  const r = 76;

  const trackPath = describeArc(cx, cy, r, startDeg, endDeg);
  const valuePath = clamped > 0 ? describeArc(cx, cy, r, startDeg, valueDeg) : "";
  const gateInner = polarToCartesian(cx, cy, r - 8, thresholdDeg);
  const gateOuter = polarToCartesian(cx, cy, r + 8, thresholdDeg);
  const knobPos = polarToCartesian(cx, cy, r, valueDeg);

  return (
    <div className="soc-card p-5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
          Risk Score
        </span>
        <span
          className={`inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-0.5 rounded-full border ${style.badge}`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
          {style.label}
        </span>
      </div>

      <div className="relative flex flex-col items-center justify-center pt-2">
        <svg viewBox="0 0 240 162" className="w-full max-w-[248px] overflow-visible">
          <path
            d={trackPath}
            fill="none"
            stroke={isDark ? "#27272A" : "#E2E8F0"}
            strokeWidth={12}
            strokeLinecap="round"
          />

          {valuePath && (
            <path
              d={valuePath}
              fill="none"
              stroke={style.stroke}
              strokeWidth={12}
              strokeLinecap="round"
              className="transition-all duration-300 ease-out"
            />
          )}

          <line
            x1={gateInner.x}
            y1={gateInner.y}
            x2={gateOuter.x}
            y2={gateOuter.y}
            stroke={isDark ? "#F59E0B" : "#D97706"}
            strokeWidth={2}
            strokeLinecap="round"
          />

          <circle
            cx={knobPos.x}
            cy={knobPos.y}
            r={4.5}
            fill={isDark ? "#09090B" : "#FFFFFF"}
            stroke={style.stroke}
            strokeWidth={2.5}
          />

          <text
            x={cx}
            y={94}
            textAnchor="middle"
            fill={isDark ? "#FAFAFA" : "#0F172A"}
            className="font-mono font-semibold"
            style={{ fontSize: "38px", letterSpacing: "-0.02em" }}
          >
            {clamped}
          </text>
          <text
            x={cx}
            y={124}
            textAnchor="middle"
            fill={isDark ? "#A1A1AA" : "#64748B"}
            className="font-mono"
            style={{ fontSize: "10px" }}
          >
            {(probability * 100).toFixed(1)}% probability · threshold 75
          </text>

          <text
            x={34}
            y={144}
            textAnchor="middle"
            fill={isDark ? "#71717A" : "#94A3B8"}
            className="font-mono"
            style={{ fontSize: "10px" }}
          >
            0
          </text>
          <text
            x={194}
            y={74}
            textAnchor="start"
            fill={isDark ? "#FBBF24" : "#D97706"}
            className="font-mono font-medium"
            style={{ fontSize: "10px" }}
          >
            75
          </text>
          <text
            x={206}
            y={144}
            textAnchor="middle"
            fill={isDark ? "#71717A" : "#94A3B8"}
            className="font-mono"
            style={{ fontSize: "10px" }}
          >
            100
          </text>
        </svg>
      </div>

      <div className="mt-2 pt-3 border-t border-slate-100 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5">
          {clamped >= 75 ? (
            <ShieldAlert className="w-3.5 h-3.5 text-rose-500 shrink-0" />
          ) : clamped >= 50 ? (
            <ShieldCheck className="w-3.5 h-3.5 text-amber-500 shrink-0" />
          ) : (
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
          )}
          <span className="font-medium text-slate-900 dark:text-zinc-100">
            {DECISION_LABELS[decision]}
          </span>
        </div>
        <span
          className={`font-mono text-[11px] px-2 py-0.5 rounded-md border tabular-nums ${
            slaPass
              ? "bg-slate-50 border-slate-200 text-slate-700 dark:bg-zinc-950 dark:border-zinc-800 dark:text-zinc-300"
              : "bg-amber-50 border-amber-200 text-amber-700 dark:bg-amber-500/10 dark:border-amber-500/25 dark:text-amber-300"
          }`}
        >
          {mlLatencyMs.toFixed(2)} ms
        </span>
      </div>
    </div>
  );
}
