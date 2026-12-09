"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Flame,
  Loader2,
  Play,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Zap,
} from "lucide-react";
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
    scenario_label: "Custom Lab Event",
  });

  const fireNormal = () =>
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
    });

  const fireVipTraveler = () =>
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
    });

  const fireVelocitySpike = () =>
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
    });

  const fireHighRiskAnomaly = () =>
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
    });

  const presets = [
    {
      label: "Normal Event",
      sub: "$48.90 · Known device · Bypass",
      badge: "FAST PATH",
      icon: CheckCircle2,
      onClick: fireNormal,
      cls: "border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 hover:border-emerald-400/50 text-emerald-300",
      badgeCls: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    },
    {
      label: "VIP Traveler (R-101)",
      sub: "650d tenure · Device swap · Step-Up",
      badge: "RETENTION",
      icon: ShieldCheck,
      onClick: fireVipTraveler,
      cls: "border-cyan-500/30 bg-cyan-500/10 hover:bg-cyan-500/20 hover:border-cyan-400/50 text-cyan-300",
      badgeCls: "bg-cyan-500/15 text-cyan-300 border-cyan-500/30",
    },
    {
      label: "Suspicious Velocity Spike",
      sub: "9 txns/5m · 3 fails · Session drop",
      badge: "VELOCITY",
      icon: AlertTriangle,
      onClick: fireVelocitySpike,
      cls: "border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 hover:border-amber-400/50 text-amber-300",
      badgeCls: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    },
    {
      label: "High-Risk Anomaly",
      sub: "$4,280 · New device · 4,850km",
      badge: "CRITICAL",
      icon: Flame,
      onClick: fireHighRiskAnomaly,
      cls: "border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 hover:border-rose-400/60 text-rose-300",
      badgeCls: "bg-rose-500/15 text-rose-300 border-rose-500/30",
    },
  ];

  return (
    <div className="soc-card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">
            Live Threat &amp; Transaction Simulator
          </h2>
          <p className="text-xs text-slate-400">
            Fire real-time events to{" "}
            <code className="font-mono text-cyan-400">POST /api/v1/score</code> or run a 5x
            rolling velocity burst
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={onBurstVelocity}
            disabled={isSubmitting}
            className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border border-cyan-500/35 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 transition disabled:opacity-50"
          >
            {isSubmitting && activeScenario?.includes("Burst") ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Zap className="w-3.5 h-3.5" />
            )}
            5x Velocity Burst
          </button>
          <button
            onClick={() => setShowCustom((v) => !v)}
            className={`inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border transition ${
              showCustom
                ? "border-cyan-500/40 bg-cyan-500/15 text-cyan-200"
                : "border-slate-700 bg-slate-800/80 hover:bg-slate-800 text-slate-200"
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            {showCustom ? "Close Lab" : "Custom Lab"}
          </button>
          <button
            onClick={() => onResetStream("usr_velocity_hot_01")}
            disabled={isSubmitting}
            title="Reset rolling velocity window"
            className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-950/60 hover:bg-slate-800 text-slate-300 transition disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {presets.map((p) => {
          const Icon = p.icon;
          return (
            <button
              key={p.label}
              onClick={p.onClick}
              disabled={isSubmitting}
              className={`group flex flex-col justify-between rounded-xl border px-3.5 py-3 text-left transition disabled:opacity-50 ${p.cls}`}
            >
              <div className="flex items-center justify-between gap-2 w-full">
                <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${p.badgeCls}`}>
                  {p.badge}
                </span>
                <Play className="w-3.5 h-3.5 opacity-70 group-hover:translate-x-0.5 transition" />
              </div>
              <div className="mt-2.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold">
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{p.label}</span>
                </div>
                <div className="text-[11px] font-mono text-slate-400 mt-0.5 truncate">{p.sub}</div>
              </div>
            </button>
          );
        })}
      </div>

      {showCustom && (
        <div className="pt-4 border-t border-slate-800/80 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <label className="space-y-1.5">
            <div className="flex justify-between">
              <span className="text-slate-400">Amount</span>
              <span className="font-mono text-slate-200">${custom.amount}</span>
            </div>
            <input
              type="range"
              min={10}
              max={6000}
              step={25}
              value={custom.amount}
              onChange={(e) => setCustom({ ...custom, amount: Number(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </label>
          <label className="space-y-1.5">
            <div className="flex justify-between">
              <span className="text-slate-400">5-min Velocity</span>
              <span className="font-mono text-slate-200">{custom.velocity} txns</span>
            </div>
            <input
              type="range"
              min={1}
              max={20}
              value={custom.velocity}
              onChange={(e) => setCustom({ ...custom, velocity: Number(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </label>
          <label className="space-y-1.5">
            <div className="flex justify-between">
              <span className="text-slate-400">Failed Attempts</span>
              <span className="font-mono text-slate-200">{custom.failed_attempts}</span>
            </div>
            <input
              type="range"
              min={0}
              max={10}
              value={custom.failed_attempts}
              onChange={(e) => setCustom({ ...custom, failed_attempts: Number(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </label>
          <label className="space-y-1.5">
            <div className="flex justify-between">
              <span className="text-slate-400">IP Risk Score</span>
              <span className="font-mono text-slate-200">{custom.ip_risk_score.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={custom.ip_risk_score}
              onChange={(e) => setCustom({ ...custom, ip_risk_score: Number(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </label>
          <label className="space-y-1.5">
            <div className="flex justify-between">
              <span className="text-slate-400">Geo Jump (km)</span>
              <span className="font-mono text-slate-200">{custom.geo_distance_km} km</span>
            </div>
            <input
              type="range"
              min={0}
              max={8000}
              step={50}
              value={custom.geo_distance_km}
              onChange={(e) => setCustom({ ...custom, geo_distance_km: Number(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </label>
          <label className="space-y-1.5">
            <div className="flex justify-between">
              <span className="text-slate-400">Account Tenure</span>
              <span className="font-mono text-slate-200">{custom.account_age_days} days</span>
            </div>
            <input
              type="range"
              min={1}
              max={1500}
              step={15}
              value={custom.account_age_days}
              onChange={(e) => setCustom({ ...custom, account_age_days: Number(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </label>
          <div className="flex items-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={() =>
                setCustom({ ...custom, device_change: custom.device_change === 1 ? 0 : 1 })
              }
              className={`px-3 py-1.5 rounded-lg border font-mono text-[11px] transition ${
                custom.device_change === 1
                  ? "border-rose-500/40 bg-rose-500/15 text-rose-300"
                  : "border-slate-700 bg-slate-950 text-slate-400"
              }`}
            >
              device_change={custom.device_change}
            </button>
            <button
              type="button"
              onClick={() =>
                setCustom({ ...custom, session_drop: custom.session_drop === 1 ? 0 : 1 })
              }
              className={`px-3 py-1.5 rounded-lg border font-mono text-[11px] transition ${
                custom.session_drop === 1
                  ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
                  : "border-slate-700 bg-slate-950 text-slate-400"
              }`}
            >
              session_drop={custom.session_drop}
            </button>
          </div>
          <div className="flex items-end justify-end">
            <button
              onClick={() => onFireEvent(custom)}
              disabled={isSubmitting}
              className="w-full sm:w-auto px-4 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-semibold transition disabled:opacity-50"
            >
              Dispatch Custom Event
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
