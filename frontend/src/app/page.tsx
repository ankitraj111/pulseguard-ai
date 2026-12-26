"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  BookOpen,
  Clock,
  Layers,
  Moon,
  Radio,
  Search,
  Shield,
  Sun,
} from "lucide-react";
import { ArchitectureView } from "@/components/ArchitectureView";
import { CopilotActionCard } from "@/components/CopilotActionCard";
import { EventSimulator } from "@/components/EventSimulator";
import { FeatureSignalsCard } from "@/components/FeatureSignalsCard";
import { PipelineTraceStrip } from "@/components/PipelineTraceStrip";
import { PolicyViewer } from "@/components/PolicyViewer";
import { RiskGauge } from "@/components/RiskGauge";
import { ShapDriversChart } from "@/components/ShapDriversChart";
import { TelemetryKpiStrip, TelemetryPanel } from "@/components/TelemetryPanel";
import {
  fetchHealth,
  fetchPolicies,
  fetchRecentDecisions,
  fetchTelemetry,
  resetSimulatorUser,
  scoreEvent,
} from "@/lib/api";
import {
  DecisionType,
  HealthResponse,
  IncomingEventPayload,
  PolicyChunk,
  ScoreResponse,
  TelemetrySummary,
} from "@/lib/types";

type ActiveTab = "command" | "policies" | "architecture";
type AuditFilter = "all" | "high" | "low";

const DECISION_BADGE: Record<DecisionType, string> = {
  ALLOW:
    "bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/25",
  MONITOR:
    "bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/25",
  STEP_UP_MFA:
    "bg-orange-50 text-orange-700 border-orange-200/80 dark:bg-orange-500/10 dark:text-orange-400 dark:border-orange-500/25",
  FREEZE_AND_ESCALATE:
    "bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/25",
};

const DECISION_TEXT: Record<DecisionType, string> = {
  ALLOW: "Approved",
  MONITOR: "Monitor",
  STEP_UP_MFA: "Step-Up MFA",
  FREEZE_AND_ESCALATE: "Freeze & Escalate",
};

export default function DashboardPage() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("command");
  const [isDark, setIsDark] = useState(false);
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

  useEffect(() => {
    const saved = window.localStorage.getItem("pulseguard-theme");
    const dark = saved === "dark";
    setIsDark(dark);
    document.documentElement.classList.toggle("dark", dark);
  }, []);

  const toggleTheme = (dark: boolean) => {
    setIsDark(dark);
    document.documentElement.classList.toggle("dark", dark);
    window.localStorage.setItem("pulseguard-theme", dark ? "dark" : "light");
  };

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
          ? `Backend unreachable (${err.message}).`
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
          amount: 1300.0,
          device_change: 1,
          failed_attempts: 1,
          session_drop: 0,
          velocity: 5,
          ip_risk_score: 0.58,
          account_age_days: 650,
          geo_distance_km: 2400,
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
    { id: "command" as const, label: "Overview", icon: Activity },
    { id: "policies" as const, label: `Policies (${policies.length})`, icon: BookOpen },
    { id: "architecture" as const, label: "Architecture", icon: Layers },
  ];

  return (
    <div className="min-h-screen flex transition-colors duration-200">
      {/* Clean Enterprise Sidebar */}
      <aside className="hidden lg:flex lg:w-60 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-950 z-30 pb-14">
        <div className="h-14 px-5 border-b border-slate-200/80 dark:border-zinc-800 flex items-center gap-2.5">
          <div className="h-7 w-7 rounded-lg bg-slate-900 dark:bg-zinc-100 flex items-center justify-center">
            <Shield className="w-3.5 h-3.5 text-white dark:text-zinc-950" />
          </div>
          <span className="text-sm font-semibold tracking-tight text-slate-900 dark:text-zinc-50">
            PulseGuard AI
          </span>
        </div>

        <div className="p-3 space-y-1 flex-1">
          <div className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
            Platform
          </div>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition ${
                  active
                    ? "bg-slate-100 text-slate-900 dark:bg-zinc-800/90 dark:text-zinc-50"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-50 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-900"
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="px-4 py-3 mx-3 rounded-lg border border-slate-200 bg-slate-50/80 dark:border-zinc-800 dark:bg-zinc-900/60 space-y-1.5 text-[11px]">
          <div className="font-medium text-slate-700 dark:text-zinc-300">Model Runtime</div>
          <div className="flex justify-between text-slate-500 dark:text-zinc-400 font-mono">
            <span>Classifier</span>
            <span className="text-slate-900 dark:text-zinc-200">LightGBM</span>
          </div>
          <div className="flex justify-between text-slate-500 dark:text-zinc-400 font-mono">
            <span>ROC-AUC</span>
            <span className="text-emerald-600 dark:text-emerald-400">0.9825</span>
          </div>
          <div className="flex justify-between text-slate-500 dark:text-zinc-400 font-mono">
            <span>Gatekeeper</span>
            <span className="text-slate-900 dark:text-zinc-200">&gt;= 75</span>
          </div>
        </div>
      </aside>

      {/* Workspace Shell */}
      <div className="flex-1 lg:pl-60 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/85 dark:border-zinc-800 dark:bg-zinc-950/85 backdrop-blur-md">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 lg:hidden">
              <div className="h-7 w-7 rounded-lg bg-slate-900 dark:bg-zinc-100 flex items-center justify-center">
                <Shield className="w-3.5 h-3.5 text-white dark:text-zinc-950" />
              </div>
              <span className="text-sm font-semibold text-slate-900 dark:text-zinc-50 whitespace-nowrap">
                PulseGuard AI
              </span>
            </div>

            <div className="hidden lg:flex items-center gap-2 text-xs">
              <span className="font-medium text-slate-900 dark:text-zinc-100">
                {activeTab === "command"
                  ? "Risk Operations Overview"
                  : activeTab === "policies"
                  ? "Policy Knowledge Base"
                  : "System Architecture"}
              </span>
              <span className="text-slate-300 dark:text-zinc-700">/</span>
              <span className="text-slate-500 dark:text-zinc-400">
                Real-Time Scoring &amp; Autonomous Decisioning
              </span>
            </div>

            <div className="flex lg:hidden items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 dark:border-zinc-800 dark:bg-zinc-900 p-0.5 text-xs">
              {navItems.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className={`px-2.5 py-1 rounded-md font-medium whitespace-nowrap transition ${
                      active
                        ? "bg-white text-slate-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-100"
                        : "text-slate-600 dark:text-zinc-400"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 text-xs shrink-0">
              {/* Light / Black Theme Switcher */}
              <div
                role="group"
                aria-label="Theme mode"
                className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100 dark:border-zinc-800 dark:bg-zinc-900 p-0.5"
              >
                <button
                  onClick={() => toggleTheme(false)}
                  title="Light mode"
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition ${
                    !isDark
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  <Sun className="w-3 h-3" />
                  <span className="hidden sm:inline">Light</span>
                </button>
                <button
                  onClick={() => toggleTheme(true)}
                  title="Black inverted mode"
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition ${
                    isDark
                      ? "bg-zinc-800 text-zinc-100 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Moon className="w-3 h-3" />
                  <span className="hidden sm:inline">Black</span>
                </button>
              </div>

              <button
                onClick={() => setAutoStream((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border font-medium whitespace-nowrap transition ${
                  autoStream
                    ? "border-indigo-300 bg-indigo-50 text-indigo-700 dark:border-indigo-500/40 dark:bg-indigo-500/15 dark:text-indigo-300"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                }`}
              >
                <Radio className={`w-3.5 h-3.5 ${autoStream ? "animate-pulse" : ""}`} />
                <span className="hidden sm:inline">
                  {autoStream ? "Streaming" : "Stream"}
                </span>
              </button>

              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border font-mono text-[11px] whitespace-nowrap ${
                  health
                    ? "border-slate-200 bg-white text-slate-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                    : "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    health ? "bg-emerald-500" : "bg-rose-500"
                  }`}
                />
                {health ? "Operational" : "Offline"}
              </span>
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
          {errorMsg && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/40 dark:bg-rose-950/30 dark:text-rose-200 px-4 py-3 text-xs">
              {errorMsg}
            </div>
          )}

          {activeTab === "policies" && <PolicyViewer chunks={policies} />}
          {activeTab === "architecture" && <ArchitectureView />}

          {activeTab === "command" && (
            <>
              {/* 1. Executive KPI Summary Strip */}
              <TelemetryKpiStrip telemetry={telemetry} />

              {/* 2. Risk Evaluation Sandbox */}
              <EventSimulator
                onFireEvent={handleFireEvent}
                onBurstVelocity={handleBurstVelocity}
                onResetStream={handleResetStream}
                isSubmitting={isSubmitting}
                activeScenario={activeScenario}
              />

              {/* 3. Decision Breakdown */}
              <section className="space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                    Event Inspection
                  </h2>
                  {selected && (
                    <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-slate-500 dark:text-zinc-400">
                      <span>{selected.event_id}</span>
                      <span>·</span>
                      <span>{selected.user_id}</span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1 text-slate-900 dark:text-zinc-200 font-medium">
                        <Clock className="w-3.5 h-3.5" />
                        {selected.latency_ms.total_ms.toFixed(2)} ms total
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
                          isDark={isDark}
                        />
                        <FeatureSignalsCard
                          features={selected.features_used}
                          backend={selected.feature_store_backend}
                        />
                      </div>

                      <div className="lg:col-span-8 space-y-4">
                        <ShapDriversChart factors={selected.top_risk_factors} isDark={isDark} />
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
                  <div className="soc-card border-dashed p-12 text-center text-sm text-slate-500 dark:text-zinc-400">
                    Select a scenario above to inspect real-time scoring, SHAP attribution, and
                    policy recommendations.
                  </div>
                )}
              </section>

              {/* 4. Live Telemetry Trend */}
              <TelemetryPanel telemetry={telemetry} history={decisions} isDark={isDark} />

              {/* 5. Decision Audit Ledger */}
              {decisions.length > 0 && (
                <section className="soc-card overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-slate-100 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
                        Audit Ledger
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                        Select any transaction to inspect attribution and policy citations
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={auditSearch}
                          onChange={(e) => setAuditSearch(e.target.value)}
                          placeholder="Search user or event..."
                          className="pl-8 pr-3 py-1 text-xs rounded-lg border border-slate-200 bg-white text-slate-900 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-slate-400"
                        />
                      </div>
                      <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 dark:border-zinc-800 dark:bg-zinc-950 p-0.5 text-[11px]">
                        {(
                          [
                            ["all", "All"],
                            ["high", "Escalated (>=75)"],
                            ["low", "Fast Path (<75)"],
                          ] as const
                        ).map(([key, label]) => (
                          <button
                            key={key}
                            onClick={() => setAuditFilter(key)}
                            className={`px-2.5 py-1 rounded-md font-medium transition ${
                              auditFilter === key
                                ? "bg-white text-slate-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-100"
                                : "text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200"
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
                      <thead className="bg-slate-50/80 text-slate-500 dark:bg-zinc-950/60 dark:text-zinc-400 text-[11px] font-medium border-b border-slate-100 dark:border-zinc-800">
                        <tr>
                          <th className="px-5 py-2.5">Scenario / Event</th>
                          <th className="px-4 py-2.5">User ID</th>
                          <th className="px-4 py-2.5">Risk Score</th>
                          <th className="px-4 py-2.5">Decision</th>
                          <th className="px-4 py-2.5">Latency</th>
                          <th className="px-4 py-2.5">Copilot</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/80">
                        {filteredDecisions.map((item) => {
                          const isActive = selected?.event_id === item.event_id;
                          const barColor =
                            item.risk_score >= 75
                              ? "bg-rose-500"
                              : item.risk_score >= 50
                              ? "bg-amber-400"
                              : "bg-emerald-500";
                          return (
                            <tr
                              key={item.event_id}
                              onClick={() => setSelected(item)}
                              className={`cursor-pointer transition ${
                                isActive
                                  ? "bg-slate-100/80 dark:bg-zinc-800/60"
                                  : "hover:bg-slate-50/80 dark:hover:bg-zinc-800/30"
                              }`}
                            >
                              <td className="px-5 py-2.5">
                                <div className="font-medium text-slate-900 dark:text-zinc-100">
                                  {item.scenario_label || item.event_id}
                                </div>
                                <div className="text-[10px] font-mono text-slate-400 dark:text-zinc-500">
                                  {item.event_id}
                                </div>
                              </td>
                              <td className="px-4 py-2.5 font-mono text-slate-600 dark:text-zinc-300">
                                {item.user_id}
                              </td>
                              <td className="px-4 py-2.5 font-mono font-semibold tabular-nums">
                                <div className="flex items-center gap-2">
                                  <span
                                    className={
                                      item.risk_score >= 75
                                        ? "text-rose-600 dark:text-rose-400"
                                        : item.risk_score >= 50
                                        ? "text-amber-600 dark:text-amber-400"
                                        : "text-emerald-600 dark:text-emerald-400"
                                    }
                                  >
                                    {item.risk_score}
                                  </span>
                                  <div className="w-12 h-1.5 rounded-full bg-slate-200 dark:bg-zinc-800 overflow-hidden">
                                    <div
                                      className={`h-full rounded-full ${barColor}`}
                                      style={{ width: `${item.risk_score}%` }}
                                    />
                                  </div>
                                </div>
                              </td>
                              <td className="px-4 py-2.5">
                                <span
                                  className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-medium ${DECISION_BADGE[item.decision]}`}
                                >
                                  {DECISION_TEXT[item.decision]}
                                </span>
                              </td>
                              <td className="px-4 py-2.5 font-mono text-slate-600 dark:text-zinc-300 tabular-nums">
                                {item.latency_ms.ml_shap_ms.toFixed(2)} ms
                              </td>
                              <td className="px-4 py-2.5 text-slate-500 dark:text-zinc-400">
                                {item.copilot_triggered ? "Policy Invoked" : "Bypassed"}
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
