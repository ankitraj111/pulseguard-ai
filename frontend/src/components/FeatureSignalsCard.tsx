"use client";

import React from "react";
import { AlertCircle, CheckCircle2, Globe, Laptop, Shield } from "lucide-react";

interface FeatureSignalsCardProps {
  features: Record<string, number>;
  backend: string;
}

export function FeatureSignalsCard({ features, backend }: FeatureSignalsCardProps) {
  const velocity = Number(features.velocity ?? 1);
  const amount = Number(features.amount ?? 0);
  const deviceChange = Number(features.device_change ?? 0);
  const failedAttempts = Number(features.failed_attempts ?? 0);
  const sessionDrop = Number(features.session_drop ?? 0);
  const ipRisk = Number(features.ip_risk_score ?? 0);
  const accountAge = Number(features.account_age_days ?? 0);
  const geoJump = Number(features.geo_distance_km ?? 0);

  return (
    <div className="soc-card p-4 space-y-3 text-xs">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Live Feature Signals
        </span>
        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-slate-400">
          {backend}
        </span>
      </div>

      {/* Binary / categorical security flags */}
      <div className="grid grid-cols-2 gap-2">
        <div
          className={`rounded-lg border px-2.5 py-2 flex items-center justify-between ${
            deviceChange === 1
              ? "border-rose-500/35 bg-rose-500/10 text-rose-200"
              : "border-slate-800 bg-slate-950/60 text-slate-300"
          }`}
        >
          <span className="inline-flex items-center gap-1.5 text-[11px]">
            <Laptop className="w-3.5 h-3.5" />
            Device
          </span>
          <span className="font-mono font-semibold text-[11px]">
            {deviceChange === 1 ? "CHANGED" : "TRUSTED"}
          </span>
        </div>

        <div
          className={`rounded-lg border px-2.5 py-2 flex items-center justify-between ${
            sessionDrop === 1
              ? "border-amber-500/35 bg-amber-500/10 text-amber-200"
              : "border-slate-800 bg-slate-950/60 text-slate-300"
          }`}
        >
          <span className="inline-flex items-center gap-1.5 text-[11px]">
            {sessionDrop === 1 ? (
              <AlertCircle className="w-3.5 h-3.5" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            )}
            Session
          </span>
          <span className="font-mono font-semibold text-[11px]">
            {sessionDrop === 1 ? "DROPPED" : "STABLE"}
          </span>
        </div>
      </div>

      {/* Key numeric telemetry with micro-bars */}
      <div className="space-y-2.5 pt-1">
        <div className="space-y-1">
          <div className="flex justify-between font-mono text-[11px]">
            <span className="text-slate-400">5m Velocity / Failed</span>
            <span className="text-slate-100">
              {velocity} txns ·{" "}
              <span className={failedAttempts >= 2 ? "text-rose-400" : "text-slate-300"}>
                {failedAttempts} fails
              </span>
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full ${
                velocity >= 6 ? "bg-rose-500" : velocity >= 4 ? "bg-amber-400" : "bg-cyan-400"
              }`}
              style={{ width: `${Math.min(100, (velocity / 15) * 100)}%` }}
            />
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex justify-between font-mono text-[11px]">
            <span className="text-slate-400">IP Reputation Risk</span>
            <span className={ipRisk >= 0.6 ? "text-rose-400" : "text-slate-100"}>
              {(ipRisk * 100).toFixed(0)}%
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full ${
                ipRisk >= 0.65 ? "bg-rose-500" : ipRisk >= 0.35 ? "bg-amber-400" : "bg-emerald-400"
              }`}
              style={{ width: `${Math.min(100, ipRisk * 100)}%` }}
            />
          </div>
        </div>
      </div>

      {/* Compact contextual metadata */}
      <div className="grid grid-cols-3 gap-2 pt-1.5 border-t border-slate-800/80 font-mono text-[11px]">
        <div>
          <div className="text-[10px] text-slate-500">Amount</div>
          <div className="text-slate-100 font-semibold">${amount.toLocaleString()}</div>
        </div>
        <div>
          <div className="text-[10px] text-slate-500 inline-flex items-center gap-1">
            <Globe className="w-2.5 h-2.5" /> Geo
          </div>
          <div className="text-slate-100 font-semibold">{geoJump.toFixed(0)} km</div>
        </div>
        <div>
          <div className="text-[10px] text-slate-500 inline-flex items-center gap-1">
            <Shield className="w-2.5 h-2.5" /> Tenure
          </div>
          <div className="text-slate-100 font-semibold">{accountAge}d</div>
        </div>
      </div>
    </div>
  );
}
