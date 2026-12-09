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
}

const TIER_STYLES: Record<
  RiskTier,
  { stroke: string; glow: string; badge: string; border: string; text: string }
> = {
  LOW: {
    stroke: "#10B981",
    glow: "rgba(16, 185, 129, 0.35)",
    badge: "bg-emerald-500/15 text-emerald-300 border-emerald-500/35",
    border: "border-emerald-500/25",
    text: "text-emerald-400",
  },
  MODERATE: {
    stroke: "#F59E0B",
    glow: "rgba(245, 158, 11, 0.35)",
    badge: "bg-amber-500/15 text-amber-300 border-amber-500/35",
    border: "border-amber-500/25",
    text: "text-amber-300",
  },
  HIGH: {
    stroke: "#F97316",
    glow: "rgba(249, 115, 22, 0.4)",
    badge: "bg-orange-500/15 text-orange-300 border-orange-500/35",
    border: "border-orange-500/30",
    text: "text-orange-400",
  },
  CRITICAL: {
    stroke: "#F43F5E",
    glow: "rgba(244, 63, 94, 0.45)",
    badge: "bg-rose-500/15 text-rose-300 border-rose-500/35",
    border: "border-rose-500/35",
    text: "text-rose-400",
  },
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
}: RiskGaugeProps) {
  const clamped = Math.max(0, Math.min(100, score));
  const style = TIER_STYLES[tier];
  const slaPass = mlLatencyMs < 15.0;

  // 220-degree arc from -110 deg to +110 deg
  const startDeg = -110;
  const totalSweep = 220;
  const endDeg = startDeg + totalSweep;
  const valueDeg = startDeg + (clamped / 100) * totalSweep;
  const thresholdDeg = startDeg + 0.75 * totalSweep;

  const cx = 120;
  const cy = 104;
  const r = 78;

  const trackPath = describeArc(cx, cy, r, startDeg, endDeg);
  const valuePath = clamped > 0 ? describeArc(cx, cy, r, startDeg, valueDeg) : "";
  const gateInner = polarToCartesian(cx, cy, r - 9, thresholdDeg);
  const gateOuter = polarToCartesian(cx, cy, r + 9, thresholdDeg);
  const knobPos = polarToCartesian(cx, cy, r, valueDeg);

  return (
    <div className={`soc-card p-5 ${style.border}`}>
      <div className="flex items-center justify-between mb-1">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          LightGBM Risk Score
        </span>
        <span
          className={`inline-flex items-center gap-1 text-[11px] font-mono font-semibold px-2.5 py-0.5 rounded-full border ${style.badge}`}
        >
          {clamped >= 75 ? (
            <ShieldAlert className="w-3 h-3" />
          ) : (
            <ShieldCheck className="w-3 h-3" />
          )}
          {tier}
        </span>
      </div>

      <div className="relative flex flex-col items-center justify-center pt-1">
        <svg viewBox="0 0 240 165" className="w-full max-w-[260px] overflow-visible">
          <defs>
            <filter id="arcGlow" x="-30%" y="-30%" width="160%" height="160%">
              <feDropShadow dx="0" dy="0" stdDeviation="4" floodColor={style.glow} />
            </filter>
          </defs>

          {/* Background track */}
          <path
            d={trackPath}
            fill="none"
            stroke="#1E293B"
            strokeWidth={14}
            strokeLinecap="round"
          />

          {/* Active risk arc */}
          {valuePath && (
            <path
              d={valuePath}
              fill="none"
              stroke={style.stroke}
              strokeWidth={14}
              strokeLinecap="round"
              filter="url(#arcGlow)"
              className="transition-all duration-300 ease-out"
            />
          )}

          {/* Gatekeeper threshold tick at 75 */}
          <line
            x1={gateInner.x}
            y1={gateInner.y}
            x2={gateOuter.x}
            y2={gateOuter.y}
            stroke="#F59E0B"
            strokeWidth={2.5}
            strokeLinecap="round"
          />

          {/* Active indicator dot */}
          <circle
            cx={knobPos.x}
            cy={knobPos.y}
            r={5}
            fill="#F8FAFC"
            stroke={style.stroke}
            strokeWidth={3}
          />

          {/* Center readout */}
          <text
            x={cx}
            y={94}
            textAnchor="middle"
            className="fill-slate-50 font-mono font-bold"
            style={{ fontSize: "40px" }}
          >
            {clamped}
          </text>
          <text
            x={cx}
            y={128}
            textAnchor="middle"
            className="fill-slate-400 font-mono"
            style={{ fontSize: "10px" }}
          >
            prob {(probability * 100).toFixed(1)}% · gate &gt;=75
          </text>

          {/* Scale labels */}
          <text x={32} y={146} textAnchor="middle" className="fill-slate-500 font-mono" style={{ fontSize: "10px" }}>
            0
          </text>
          <text x={196} y={76} textAnchor="start" className="fill-amber-400 font-mono" style={{ fontSize: "10px" }}>
            75
          </text>
          <text x={208} y={146} textAnchor="middle" className="fill-slate-500 font-mono" style={{ fontSize: "10px" }}>
            100
          </text>
        </svg>
      </div>

      <div className="mt-1 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          {clamped >= 75 ? (
            <ShieldAlert className={`w-3.5 h-3.5 shrink-0 ${style.text}`} />
          ) : (
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          )}
          <span className="font-mono font-semibold text-slate-100 truncate">{decision}</span>
        </div>
        <span
          className={`font-mono text-[11px] px-2 py-0.5 rounded-md border tabular-nums shrink-0 ${
            slaPass
              ? "bg-cyan-500/10 border-cyan-500/30 text-cyan-300"
              : "bg-amber-500/10 border-amber-500/30 text-amber-300"
          }`}
        >
          {mlLatencyMs.toFixed(2)} ms · {slaPass ? "SLA <15ms" : "SLA WARN"}
        </span>
      </div>
    </div>
  );
}
