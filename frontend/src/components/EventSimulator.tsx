"use client";

import React, { useState } from "react";
import { ArrowUpRight, Loader2, RotateCcw, Sliders, Zap } from "lucide-react";
import { IncomingEventPayload } from "@/lib/types";

interface EventSimulatorProps {
  onFireEvent: (payload: IncomingEventPayload) => Promise<void>;
  onBurstVelocity: () => Promise<void>;
  onResetStream: (userId: string) => Promise<void>;
  isSubmitting: boolean;
  activeScenario: string | null;
}

export function EventSimulator({
  onFireEvent,
  onBurstVelocity,
  onResetStream,
  isSubmitting,
  activeScenario,
}: EventSimulatorProps) {
  const [showCustom, setShowCustom] = useState(false);
  const [custom, setCustom] = useState<IncomingEventPayload>({
    user_id: "usr_custom_777",
    amount: 650,
    device_change: 1,
    failed_attempts: 2,
    session_drop: 0,
    velocity: 5,
    ip_risk_score: 0.45,
    account_age_days: 180,
    geo_distance_km: 420,
    scenario_label: "Custom Evaluation",
  });

  const presets = [
    {
      label: "Normal Checkout",
      tag: "Low Risk",
      dot: "bg-emerald-500",
      sub: "$48.90 · Trusted device",
      onClick: () =>
        onFireEvent({
          user_id: `usr_normal_${Math.floor(100 + Math.random() * 899)}`,
          amount: 48.9,
          device_change: 0,
          failed_attempts: 0,
          session_drop: 0,
          velocity: 1,
          ip_risk_score: 0.07,
          account_age_days: 910,
          geo_distance_km: 3.4,
          scenario_label: "Normal Event",
        }),
    },
    {
      label: "VIP Traveler",
      tag: "Retention R-101",
      dot: "bg-indigo-500",
      sub: "650d tenure · Device swap",
      onClick: () =>
        onFireEvent({
          user_id: `usr_vip_${Math.floor(100 + Math.random() * 899)}`,
          amount: 1300.0,
          device_change: 1,
          failed_attempts: 1,
          session_drop: 0,
          velocity: 5,
          ip_risk_score: 0.58,
          account_age_days: 650,
          geo_distance_km: 2400.0,
          scenario_label: "VIP Traveler (Rule R-101)",
        }),
    },
    {
      label: "Velocity Spike",
      tag: "Elevated",
      dot: "bg-amber-500",
      sub: "9 txns/5m · 3 failed logins",
      onClick: () =>
        onFireEvent({
          user_id: "usr_velocity_hot_01",
          amount: 540.0,
          device_change: 0,
          is_failed_attempt: true,
          failed_attempts: 3,
          session_drop: 1,
          velocity: 9,
          ip_risk_score: 0.58,
          account_age_days: 420,
          geo_distance_km: 180.0,
          scenario_label: "Suspicious Velocity Spike",
        }),
    },
    {
      label: "Account Takeover",
      tag: "Critical",
      dot: "bg-rose-500",
      sub: "$4,280 · New device · 4,850km",
      onClick: () =>
        onFireEvent({
          user_id: `usr_ato_${Math.floor(100 + Math.random() * 899)}`,
          amount: 4280.0,
          device_change: 1,
          failed_attempts: 5,
          session_drop: 1,
          velocity: 12,
          ip_risk_score: 0.91,
          account_age_days: 38,
          geo_distance_km: 4850.0,
          scenario_label: "High-Risk Anomaly",
        }),
    },
  ];

  return (
    <div className="soc-card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
            Risk Evaluation Sandbox
          </h2>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            Trigger a transaction profile or simulate a real-time velocity burst
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={onBurstVelocity}
            disabled={isSubmitting}
            className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-950 transition disabled:opacity-50"
          >
            {isSubmitting && activeScenario?.includes("Burst") ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Zap className="w-3.5 h-3.5" />
            )}
            Run 5x Velocity Burst
          </button>
          <button
            onClick={() => setShowCustom((v) => !v)}
            className={`inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border transition ${
              showCustom
                ? "border-slate-900 bg-slate-100 text-slate-900 dark:border-zinc-400 dark:bg-zinc-800 dark:text-zinc-100"
                : "border-slate-200 bg-white hover:bg-slate-50 text-slate-700 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:bg-zinc-800 dark:text-zinc-300"
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            Parameters
          </button>
          <button
            onClick={() => onResetStream("usr_velocity_hot_01")}
            disabled={isSubmitting}
            title="Reset rolling velocity window"
            className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:bg-zinc-800 dark:text-zinc-400 transition disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {presets.map((p) => (
          <button
            key={p.label}
            onClick={p.onClick}
            disabled={isSubmitting}
            className="group rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-white hover:border-slate-300 hover:shadow-sm dark:border-zinc-800 dark:bg-zinc-950/60 dark:hover:bg-zinc-800/80 dark:hover:border-zinc-700 px-4 py-3 text-left transition disabled:opacity-50"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                <span className={`h-1.5 w-1.5 rounded-full ${p.dot}`} />
                {p.tag}
              </span>
              <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-700 dark:text-zinc-500 dark:group-hover:text-zinc-200 transition" />
            </div>
            <div className="mt-2 text-xs font-semibold text-slate-900 dark:text-zinc-100">
              {p.label}
            </div>
            <div className="mt-0.5 text-[11px] font-mono text-slate-500 dark:text-zinc-400 truncate">
              {p.sub}
            </div>
          </button>
        ))}
      </div>

      {showCustom && (
        <div className="pt-4 border-t border-slate-100 dark:border-zinc-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <label className="space-y-1.5">
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-zinc-400">Amount</span>
              <span className="font-mono text-slate-900 dark:text-zinc-100">${custom.amount}</span>
            </div>
            <input
              type="range"
              min={10}
              max={6000}
              step={25}
              value={custom.amount}
              onChange={(e) => setCustom({ ...custom, amount: Number(e.target.value) })}
              className="w-full accent-indigo-600 dark:accent-indigo-400"
            />
          </label>
          <label className="space-y-1.5">
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-zinc-400">5-min Velocity</span>
              <span className="font-mono text-slate-900 dark:text-zinc-100">
                {custom.velocity} txns
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={20}
              value={custom.velocity}
              onChange={(e) => setCustom({ ...custom, velocity: Number(e.target.value) })}
              className="w-full accent-indigo-600 dark:accent-indigo-400"
            />
          </label>
          <label className="space-y-1.5">
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-zinc-400">Failed Attempts</span>
              <span className="font-mono text-slate-900 dark:text-zinc-100">
                {custom.failed_attempts}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={10}
              value={custom.failed_attempts}
              onChange={(e) => setCustom({ ...custom, failed_attempts: Number(e.target.value) })}
              className="w-full accent-indigo-600 dark:accent-indigo-400"
            />
          </label>
          <label className="space-y-1.5">
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-zinc-400">IP Risk Score</span>
              <span className="font-mono text-slate-900 dark:text-zinc-100">
                {custom.ip_risk_score.toFixed(2)}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={custom.ip_risk_score}
              onChange={(e) => setCustom({ ...custom, ip_risk_score: Number(e.target.value) })}
              className="w-full accent-indigo-600 dark:accent-indigo-400"
            />
          </label>
          <label className="space-y-1.5">
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-zinc-400">Geo Jump</span>
              <span className="font-mono text-slate-900 dark:text-zinc-100">
                {custom.geo_distance_km} km
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={8000}
              step={50}
              value={custom.geo_distance_km}
              onChange={(e) => setCustom({ ...custom, geo_distance_km: Number(e.target.value) })}
              className="w-full accent-indigo-600 dark:accent-indigo-400"
            />
          </label>
          <label className="space-y-1.5">
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-zinc-400">Account Tenure</span>
              <span className="font-mono text-slate-900 dark:text-zinc-100">
                {custom.account_age_days} days
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={1500}
              step={15}
              value={custom.account_age_days}
              onChange={(e) => setCustom({ ...custom, account_age_days: Number(e.target.value) })}
              className="w-full accent-indigo-600 dark:accent-indigo-400"
            />
          </label>
          <div className="flex items-center gap-2 pt-2">
            <button
              type="button"
              onClick={() =>
                setCustom({ ...custom, device_change: custom.device_change === 1 ? 0 : 1 })
              }
              className={`px-3 py-1.5 rounded-lg border font-mono text-[11px] transition ${
                custom.device_change === 1
                  ? "border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-300"
                  : "border-slate-200 bg-slate-50 text-slate-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400"
              }`}
            >
              Device Swap: {custom.device_change ? "Yes" : "No"}
            </button>
            <button
              type="button"
              onClick={() =>
                setCustom({ ...custom, session_drop: custom.session_drop === 1 ? 0 : 1 })
              }
              className={`px-3 py-1.5 rounded-lg border font-mono text-[11px] transition ${
                custom.session_drop === 1
                  ? "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300"
                  : "border-slate-200 bg-slate-50 text-slate-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400"
              }`}
            >
              Session Drop: {custom.session_drop ? "Yes" : "No"}
            </button>
          </div>
          <div className="flex items-end justify-end">
            <button
              onClick={() => onFireEvent(custom)}
              disabled={isSubmitting}
              className="w-full sm:w-auto px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium transition disabled:opacity-50"
            >
              Evaluate Payload
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
