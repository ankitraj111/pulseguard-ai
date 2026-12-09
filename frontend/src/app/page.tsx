"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  BookOpen,
  Clock,
  Cpu,
  Layers,
  Radio,
  Search,
  Shield,
  Sparkles,
} from "lucide-react";
import { ArchitectureView } from "@/components/ArchitectureView";
import { CopilotActionCard } from "@/components/CopilotActionCard";
import { EventSimulator } from "@/components/EventSimulator";
import { FeatureSignalsCard } from "@/components/FeatureSignalsCard";
import { PipelineTraceStrip } from "@/components/PipelineTraceStrip";
import { PolicyViewer } from "@/components/PolicyViewer";
import { RiskGauge } from "@/components/RiskGauge";
import { ShapDriversChart } from "@/components/ShapDriversChart";
import { TelemetryPanel } from "@/components/TelemetryPanel";
import {
  fetchHealth,
  fetchPolicies,
  fetchRecentDecisions,
  fetchTelemetry,
  resetSimulatorUser,
  scoreEvent,
} from "@/lib/api";
import {
  HealthResponse,
  IncomingEventPayload,
  PolicyChunk,
  ScoreResponse,
  TelemetrySummary,
} from "@/lib/types";

type ActiveTab = "command" | "policies" | "architecture";
type AuditFilter = "all" | "high" | "low";

export default function DashboardPage() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("command");
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [telemetry, setTelemetry] = useState<TelemetrySummary | null>(null);
  const [decisions, setDecisions] = useState<ScoreResponse[]>([]);
  const [policies, setPolicies] = useState<PolicyChunk[]>([]);
  const [selected, setSelected] = useState<ScoreResponse | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeScenario, setActiveScenario] = useState<string | null>(null);
  const [autoStream, setAutoStream] = useState(false);
  const [auditFilter, setAuditFilter] = useState<AuditFilter>("all");
  const [auditSearch, setAuditSearch] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const refreshState = useCallback(async () => {
    try {
      const [h, t, d, p] = await Promise.all([
        fetchHealth(),
        fetchTelemetry(),
        fetchRecentDecisions(30),
        fetchPolicies(),
      ]);
      setHealth(h);
      setTelemetry(t);
      setDecisions(d);
      setPolicies(p);
      setSelected((prev) => prev ?? d[0] ?? null);
      setErrorMsg(null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `Backend unreachable (${err.message}). Start FastAPI on port 8000.`
          : "Backend unreachable"
      );
    }
  }, []);

  useEffect(() => {
    refreshState();
  }, [refreshState]);

  const handleFireEvent = useCallback(async (payload: IncomingEventPayload) => {
    setIsSubmitting(true);
    setActiveScenario(payload.scenario_label || "Scoring");
    setErrorMsg(null);
    try {
      const result = await scoreEvent(payload);
      setSelected(result);
      setDecisions((prev) => [result, ...prev].slice(0, 30));
      const t = await fetchTelemetry();
      setTelemetry(t);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Scoring request failed");
    } finally {
      setIsSubmitting(false);
      setActiveScenario(null);
    }
  }, []);

  const handleBurstVelocity = async () => {
    setIsSubmitting(true);
    setActiveScenario("Velocity Burst");
    setErrorMsg(null);
    const burstUser = `usr_burst_${Math.floor(100 + Math.random() * 899)}`;
    try {
      await resetSimulatorUser(burstUser);
      for (let i = 0; i < 5; i++) {
        const res = await scoreEvent({
          user_id: burstUser,
          amount: 180 + i * 165,
          device_change: i >= 3 ? 1 : 0,
          is_failed_attempt: i >= 2,
          session_drop: i >= 4 ? 1 : 0,
          ip_risk_score: 0.25 + i * 0.14,
          account_age_days: 210,
          geo_distance_km: i >= 3 ? 950 : 12,
          scenario_label: `Velocity Burst #${i + 1}/5`,
        });
        setSelected(res);
        setDecisions((prev) => [res, ...prev].slice(0, 30));
      }
      const t = await fetchTelemetry();
      setTelemetry(t);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Burst simulation failed");
    } finally {
      setIsSubmitting(false);
      setActiveScenario(null);
    }
  };

  const handleResetStream = async (userId: string) => {
    try {
      await resetSimulatorUser(userId);
    } catch {
      // ignore if backend unavailable
    }
  };

  useEffect(() => {
    if (!autoStream) return;
    const timer = setInterval(() => {
      const roll = Math.random();
      if (roll < 0.65) {
        void handleFireEvent({
          user_id: `usr_live_${Math.floor(1000 + Math.random() * 900)}`,
          amount: Number((22 + Math.random() * 140).toFixed(2)),
          device_change: 0,
          failed_attempts: 0,
          session_drop: 0,
          velocity: 1 + Math.floor(Math.random() * 2),
          ip_risk_score: Number((0.05 + Math.random() * 0.12).toFixed(2)),
          account_age_days: 400 + Math.floor(Math.random() * 900),
          geo_distance_km: Number((Math.random() * 25).toFixed(1)),
          scenario_label: "Live Stream · Normal",
        });
      } else if (roll < 0.85) {
        void handleFireEvent({
          user_id: `usr_live_${Math.floor(2000 + Math.random() * 500)}`,
          amount: Number((350 + Math.random() * 600).toFixed(2)),
          device_change: 1,
          failed_attempts: 1,
          session_drop: 0,
          velocity: 4,
          ip_risk_score: 0.45,
          account_age_days: 740,
          geo_distance_km: 1200,
          scenario_label: "Live Stream · VIP Check",
        });
      } else {
        void handleFireEvent({
          user_id: `usr_ato_${Math.floor(100 + Math.random() * 899)}`,
          amount: Number((1800 + Math.random() * 3200).toFixed(2)),
          device_change: 1,
          failed_attempts: 4,
          session_drop: 1,
          velocity: 10,
          ip_risk_score: 0.88,
          account_age_days: 35,
          geo_distance_km: 4100,
          scenario_label: "Live Stream · Anomaly",
        });
      }
    }, 2600);
    return () => clearInterval(timer);
  }, [autoStream, handleFireEvent]);

  const filteredDecisions = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return decisions.filter((item) => {
      if (auditFilter === "high" && item.risk_score < 75) return false;
      if (auditFilter === "low" && item.risk_score >= 75) return false;
      if (!q) return true;
      return (
        item.user_id.toLowerCase().includes(q) ||
        item.event_id.toLowerCase().includes(q) ||
        item.decision.toLowerCase().includes(q) ||
        (item.scenario_label || "").toLowerCase().includes(q)
      );
    });
  }, [decisions, auditFilter, auditSearch]);

  const navItems = [
    { id: "command" as const, label: "Command Center", icon: Activity },
    { id: "policies" as const, label: `Policies (${policies.length})`, icon: BookOpen },
    { id: "architecture" as const, label: "Architecture", icon: Layers },
  ];

  return (
    <div className="min-h-screen flex bg-[#090D16]">
      {/* Desktop SOC Left Navigation Rail */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-800/80 bg-[#070B14]/95 backdrop-blur-xl z-30">
        <div className="p-5 border-b border-slate-800/80 flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-cyan-500/15 border border-cyan-500/35 flex items-center justify-center shadow-[0_0_20px_rgba(6,182,212,0.2)]">
            <Shield className="w-4 h-4 text-cyan-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold tracking-tight text-slate-50">
                PulseGuard AI
              </span>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                SOC
              </span>
            </div>
            <div className="text-[11px] text-slate-400">Decision Intelligence</div>
          </div>
        </div>

        <div className="p-3 space-y-1 flex-1">
          <div className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Workspace
          </div>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium transition ${
                  active
                    ? "bg-cyan-500/15 text-cyan-300 border border-cyan-500/30"
                    : "text-slate-400 hover:text-slate-100 hover:bg-slate-900/70 border border-transparent"
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Model & Engine Metadata Footer */}
        <div className="p-4 m-3 rounded-xl border border-slate-800 bg-slate-900/60 space-y-2.5 text-[11px] font-mono">
          <div className="flex items-center gap-1.5 text-slate-300 font-semibold">
            <Cpu className="w-3.5 h-3.5 text-cyan-400" />
            Engine Specs
          </div>
          <div className="space-y-1 text-slate-400">
            <div className="flex justify-between">
              <span>Model</span>
              <span className="text-slate-200">LightGBM</span>
            </div>
            <div className="flex justify-between">
              <span>ROC-AUC</span>
              <span className="text-emerald-400">0.9825</span>
            </div>
            <div className="flex justify-between">
              <span>Gatekeeper</span>
              <span className="text-amber-300">&gt;= 75</span>
            </div>
            <div className="flex justify-between">
              <span>Vector DB</span>
              <span className="text-slate-200">{health?.indexed_policy_chunks ?? 13} chunks</span>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Command Header */}
        <header className="sticky top-0 z-20 border-b border-slate-800/80 bg-[#070B14]/85 backdrop-blur-xl">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 min-h-14 py-2 flex flex-wrap items-center justify-between gap-3">
            {/* Compact brand + mobile nav */}
            <div className="flex items-center gap-3 lg:hidden">
              <div className="h-8 w-8 rounded-lg bg-cyan-500/15 border border-cyan-500/35 flex items-center justify-center">
                <Shield className="w-4 h-4 text-cyan-400" />
              </div>
              <span className="text-sm font-bold text-slate-50 whitespace-nowrap">
                PulseGuard AI
              </span>
            </div>

            <div className="hidden lg:flex items-center gap-2 text-xs text-slate-400">
              <span className="font-mono text-slate-300">
                {activeTab === "command"
                  ? "Real-Time Risk Scoring & Copilot Feed"
                  : activeTab === "policies"
                  ? "ChromaDB Policy Knowledge Base"
                  : "System Architecture"}
              </span>
            </div>

            {/* Mobile/Tablet Tabs */}
            <div className="flex lg:hidden items-center gap-1 rounded-xl border border-slate-800 bg-slate-900/90 p-1 text-xs">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-medium whitespace-nowrap transition ${
                      active
                        ? "bg-cyan-500/15 text-cyan-300 border border-cyan-500/30"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {item.label}
                  </button>
                );
              })}
            </div>

            {/* Live Stream & API Health Controls */}
            <div className="flex items-center gap-2 text-xs font-mono shrink-0">
              <button
                onClick={() => setAutoStream((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border whitespace-nowrap transition ${
                  autoStream
                    ? "border-cyan-500/40 bg-cyan-500/15 text-cyan-300"
                    : "border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800"
                }`}
              >
                <Radio className={`w-3.5 h-3.5 ${autoStream ? "animate-pulse text-cyan-400" : ""}`} />
                <span>{autoStream ? "Live Stream: ON" : "Live Stream: OFF"}</span>
              </button>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border whitespace-nowrap ${
                  health
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                    : "border-rose-500/30 bg-rose-500/10 text-rose-300"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    health ? "bg-emerald-400 animate-pulse" : "bg-rose-400"
                  }`}
                />
                {health ? `Online · ${health.feature_store_backend}` : "Offline"}
              </span>
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
          {errorMsg && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-xs text-rose-200">
              {errorMsg}
            </div>
          )}

          {activeTab === "policies" && <PolicyViewer chunks={policies} />}
          {activeTab === "architecture" && <ArchitectureView />}

          {activeTab === "command" && (
            <>
              {/* 1. Live Threat & Transaction Simulator */}
              <EventSimulator
                onFireEvent={handleFireEvent}
                onBurstVelocity={handleBurstVelocity}
                onResetStream={handleResetStream}
                isSubmitting={isSubmitting}
                activeScenario={activeScenario}
              />

              {/* 2. Real-Time Decision Intelligence */}
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-cyan-400" />
                    <h2 className="text-sm font-semibold text-slate-100">
                      Real-Time Decision Intelligence
                    </h2>
                  </div>
                  {selected && (
                    <div className="flex flex-wrap items-center gap-2.5 text-xs font-mono text-slate-400">
                      <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-300">
                        {selected.event_id}
                      </span>
                      <span>user={selected.user_id}</span>
                      <span className="inline-flex items-center gap-1 text-cyan-300">
                        <Clock className="w-3.5 h-3.5" />
                        Total: {selected.latency_ms.total_ms.toFixed(2)} ms
                      </span>
                    </div>
                  )}
                </div>

                {selected ? (
                  <div className="space-y-4">
                    <PipelineTraceStrip event={selected} />

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                      <div className="lg:col-span-4 space-y-4">
                        <RiskGauge
                          score={selected.risk_score}
                          probability={selected.risk_probability}
                          tier={selected.risk_tier}
                          decision={selected.decision}
                          mlLatencyMs={selected.latency_ms.ml_shap_ms}
                        />
                        <FeatureSignalsCard
                          features={selected.features_used}
                          backend={selected.feature_store_backend}
                        />
                      </div>

                      <div className="lg:col-span-8 space-y-4">
                        <ShapDriversChart factors={selected.top_risk_factors} />
                        <CopilotActionCard
                          copilotTriggered={selected.copilot_triggered}
                          riskScore={selected.risk_score}
                          copilotLatencyMs={selected.latency_ms.copilot_ms}
                          actionPlan={selected.action_plan}
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="soc-card border-dashed p-12 text-center text-sm text-slate-400">
                    Trigger a scenario above or enable{" "}
                    <strong className="text-cyan-300">Live Stream</strong> to inspect LightGBM risk
                    scoring, SHAP attributions, and RAG Copilot decisions.
                  </div>
                )}
              </section>

              {/* 3. System Telemetry Panel */}
              <section className="space-y-3">
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-cyan-400" />
                  <h2 className="text-sm font-semibold text-slate-100">
                    System Telemetry &amp; Cost-Aware Routing
                  </h2>
                </div>
                <TelemetryPanel telemetry={telemetry} history={decisions} />
              </section>

              {/* 4. Filterable Audit Stream */}
              {decisions.length > 0 && (
                <section className="soc-card overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                        Decision Audit Stream
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        Click any row to inspect its full SHAP drivers and Copilot action plan
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={auditSearch}
                          onChange={(e) => setAuditSearch(e.target.value)}
                          placeholder="Filter user / event..."
                          className="pl-8 pr-3 py-1 text-xs rounded-lg border border-slate-700 bg-slate-950 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
                        />
                      </div>
                      <div className="inline-flex rounded-lg border border-slate-800 bg-slate-950/70 p-0.5 text-[11px]">
                        {(
                          [
                            ["all", "All"],
                            ["high", "High >=75"],
                            ["low", "Fast <75"],
                          ] as const
                        ).map(([key, label]) => (
                          <button
                            key={key}
                            onClick={() => setAuditFilter(key)}
                            className={`px-2.5 py-1 rounded-md transition ${
                              auditFilter === key
                                ? "bg-slate-800 text-cyan-300"
                                : "text-slate-400 hover:text-slate-200"
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-950/70 text-slate-400 uppercase text-[10px] tracking-wider">
                        <tr>
                          <th className="px-5 py-2.5">Scenario / Event</th>
                          <th className="px-4 py-2.5">User</th>
                          <th className="px-4 py-2.5">Risk Score</th>
                          <th className="px-4 py-2.5">Decision</th>
                          <th className="px-4 py-2.5">ML+SHAP</th>
                          <th className="px-4 py-2.5">Gatekeeper</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {filteredDecisions.map((item) => {
                          const isActive = selected?.event_id === item.event_id;
                          const barColor =
                            item.risk_score >= 75
                              ? "bg-rose-500"
                              : item.risk_score >= 50
                              ? "bg-amber-400"
                              : "bg-emerald-400";
                          return (
                            <tr
                              key={item.event_id}
                              onClick={() => setSelected(item)}
                              className={`cursor-pointer transition ${
                                isActive ? "bg-cyan-500/10" : "hover:bg-slate-800/40"
                              }`}
                            >
                              <td className="px-5 py-2.5 font-mono text-slate-200">
                                <div className="font-medium">
                                  {item.scenario_label || item.event_id}
                                </div>
                                <div className="text-[10px] text-slate-500">{item.event_id}</div>
                              </td>
                              <td className="px-4 py-2.5 font-mono text-slate-300">{item.user_id}</td>
                              <td className="px-4 py-2.5 font-mono font-bold tabular-nums">
                                <div className="flex items-center gap-2">
                                  <span
                                    className={
                                      item.risk_score >= 75
                                        ? "text-rose-400"
                                        : item.risk_score >= 50
                                        ? "text-amber-300"
                                        : "text-emerald-400"
                                    }
                                  >
                                    {item.risk_score}
                                  </span>
                                  <div className="w-14 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                                    <div
                                      className={`h-full rounded-full ${barColor}`}
                                      style={{ width: `${item.risk_score}%` }}
                                    />
                                  </div>
                                </div>
                              </td>
                              <td className="px-4 py-2.5 font-mono text-slate-200">
                                {item.decision}
                              </td>
                              <td className="px-4 py-2.5 font-mono text-cyan-400 tabular-nums">
                                {item.latency_ms.ml_shap_ms.toFixed(2)} ms
                              </td>
                              <td className="px-4 py-2.5 font-mono">
                                {item.copilot_triggered ? (
                                  <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/25 text-[11px]">
                                    Copilot Invoked
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/25 text-[11px]">
                                    Bypassed
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
