"use client";

import React from "react";
import { Bot, Cpu, Database, Layers, ShieldCheck, Activity } from "lucide-react";

const LAYERS = [
  {
    step: "01",
    title: "Presentation Layer — SOC Command Center",
    stack: "Next.js 15 App Router · TypeScript · TailwindCSS · Recharts",
    desc: "Dual-theme (Light & Black Inverted) real-time event simulation, risk gauge, SHAP attribution bars, policy viewer, and live telemetry charts.",
    icon: Layers,
    accent:
      "text-sky-600 border-sky-200 bg-sky-50 dark:text-sky-400 dark:border-sky-500/30 dark:bg-sky-500/10",
  },
  {
    step: "02",
    title: "API Gateway & Inference Layer",
    stack: "FastAPI (Async) · Pydantic v2 · Prometheus Client",
    desc: "Validates incoming event payloads, orchestrates feature lookups + ML inference, and exports /metrics histograms.",
    icon: Activity,
    accent:
      "text-indigo-600 border-indigo-200 bg-indigo-50 dark:text-indigo-400 dark:border-indigo-500/30 dark:bg-indigo-500/10",
  },
  {
    step: "03",
    title: "Real-Time Feature Store",
    stack: "Redis Pipelined ZSET (5-min Rolling Window) + In-Memory Fallback",
    desc: "Tracks per-user 5-minute transaction velocity, failed attempt counters, and IP reputation in <2ms.",
    icon: Database,
    accent:
      "text-violet-600 border-violet-200 bg-violet-50 dark:text-violet-400 dark:border-violet-500/30 dark:bg-violet-500/10",
  },
  {
    step: "04",
    title: "Classical ML & XAI Engine",
    stack: "LightGBM (0.9825 ROC-AUC) + SHAP TreeExplainer",
    desc: "Computes calibrated 0–100 risk scores and extracts top-3 human-readable SHAP risk drivers in ~0.4–1.5ms.",
    icon: Cpu,
    accent:
      "text-emerald-600 border-emerald-200 bg-emerald-50 dark:text-emerald-400 dark:border-emerald-500/30 dark:bg-emerald-500/10",
  },
  {
    step: "05",
    title: "Cost-Aware Gatekeeper & RAG Copilot",
    stack: "ChromaDB · LangChain (Groq / OpenAI / Ollama / Local Policy Synthesizer)",
    desc: "Bypasses LLM calls for <75 risk scores; retrieves fraud & retention policy rules for >=75 to emit structured JSON action plans.",
    icon: Bot,
    accent:
      "text-amber-600 border-amber-200 bg-amber-50 dark:text-amber-400 dark:border-amber-500/30 dark:bg-amber-500/10",
  },
  {
    step: "06",
    title: "Audit Persistence & Observability",
    stack: "SQLite Audit Store · Prometheus · Grafana · Docker Compose",
    desc: "Logs every scored event, SHAP driver bundle, and AI action plan for compliance auditability and p95 latency tracking.",
    icon: ShieldCheck,
    accent:
      "text-rose-600 border-rose-200 bg-rose-50 dark:text-rose-400 dark:border-rose-500/30 dark:bg-rose-500/10",
  },
];

export function ArchitectureView() {
  return (
    <div className="space-y-4">
      <div className="soc-card p-5">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          PulseGuard AI — End-to-End Decision Architecture
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Designed for sub-15ms scoring on normal traffic while reserving RAG + LLM reasoning
          strictly for high-risk anomalies (
          <code className="font-mono text-amber-700 dark:text-amber-300">score &gt;= 75</code>).
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {LAYERS.map((layer) => {
          const Icon = layer.icon;
          return (
            <div key={layer.step} className="soc-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div
                  className={`h-9 w-9 rounded-xl border flex items-center justify-center ${layer.accent}`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <span className="text-xs font-mono text-slate-400 dark:text-slate-500">
                  LAYER {layer.step}
                </span>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {layer.title}
                </h3>
                <div className="text-[11px] font-mono text-sky-700 dark:text-sky-300 mt-1">
                  {layer.stack}
                </div>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {layer.desc}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
