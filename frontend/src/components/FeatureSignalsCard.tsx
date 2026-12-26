"use client";

import React from "react";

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

  const rows = [
    {
      label: "Transaction Amount",
      value: `$${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      alert: amount >= 1000,
    },
    {
      label: "5-Min Velocity",
      value: `${velocity} events`,
      alert: velocity >= 6,
    },
    {
      label: "Failed Attempts",
      value: `${failedAttempts}`,
      alert: failedAttempts >= 2,
    },
    {
      label: "Device Fingerprint",
      value: deviceChange === 1 ? "New / Unrecognized" : "Trusted",
      alert: deviceChange === 1,
    },
    {
      label: "Session Continuity",
      value: sessionDrop === 1 ? "Abrupt Drop" : "Normal",
      alert: sessionDrop === 1,
    },
    {
      label: "IP Risk Score",
      value: `${(ipRisk * 100).toFixed(0)} / 100`,
      alert: ipRisk >= 0.6,
    },
    {
      label: "Geo Distance Jump",
      value: `${geoJump.toLocaleString()} km`,
      alert: geoJump >= 500,
    },
    {
      label: "Account Tenure",
      value: `${accountAge} days`,
      alert: accountAge < 60,
    },
  ];

  return (
    <div className="soc-card p-5 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-medium text-slate-500 dark:text-zinc-400">
          Evaluated Signal Vector
        </h3>
        <span className="text-[10px] font-mono text-slate-400 dark:text-zinc-500">
          {backend}
        </span>
      </div>

      <dl className="divide-y divide-slate-100 dark:divide-zinc-800/80 text-xs">
        {rows.map((r) => (
          <div key={r.label} className="py-2 flex items-center justify-between gap-2">
            <dt className="text-slate-500 dark:text-zinc-400">{r.label}</dt>
            <dd
              className={`font-mono font-medium tabular-nums ${
                r.alert
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-slate-900 dark:text-zinc-100"
              }`}
            >
              {r.value}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
