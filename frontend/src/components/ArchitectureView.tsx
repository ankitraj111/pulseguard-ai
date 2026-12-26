"use client";

import React from "react";
import { Activity, Bot, Cpu, Database, Layers, ShieldCheck } from "lucide-react";

const LAYERS = [
  {
    step: "01",
    title: "Presentation Layer",
    stack: "Next.js 15 App Router · TypeScript · TailwindCSS · Recharts",
    desc: "Dual-theme (Light & Black Inverted) executive workspace with real-time scenario sandbox, risk gauge, SHAP attribution, and audit ledger.",
    icon: Layers,
  },
  {
    step: "02",
    title: "API Gateway & Inference Layer",
    stack: "FastAPI (Async) · Pydantic v2 · Prometheus Client",
    desc: "Validates incoming event payloads, orchestrates feature lookups + ML inference, and exports Prometheus latency histograms.",
    icon: Activity,
  },
  {
    step: "03",
    title: "Real-Time Feature Store",
    stack: "Redis Pipelined ZSET (5-min Rolling Window) + In-Memory Fallback",
    desc: "Tracks per-user 5-minute transaction velocity, failed attempt counters, and IP reputation in <2ms.",
    icon: Database,
  },
  {
    step: "04",
    title: "Classical ML & XAI Engine",
    stack: "LightGBM (0.9825 ROC-AUC) + SHAP TreeExplainer",
    desc: "Computes calibrated 0–100 risk scores and extracts top-3 human-readable SHAP risk drivers in ~0.4–1.5ms.",
    icon: Cpu,
  },
  {
    step: "05",
    title: "Cost-Aware Gatekeeper & Policy Copilot",
    stack: "ChromaDB · LangChain (Groq / OpenAI / Ollama / Policy Synthesizer)",
    desc: "Bypasses LLM calls for <75 risk scores; retrieves fraud & retention policy rules for >=75 to emit structured JSON action plans.",
    icon: Bot,
  },
  {
    step: "06",
    title: "Audit Persistence & Observability",
    stack: "SQLite Audit Store · Prometheus · Grafana · Docker Compose",
    desc: "Logs every scored event, SHAP driver bundle, and AI action plan for compliance auditability and p95 latency tracking.",
    icon: ShieldCheck,
  },
];

export function ArchitectureView() {
  return (
    <div className="space-y-4">
      <div className="soc-card p-5">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
          End-to-End Decision Architecture
        </h2>
        <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
          Designed for sub-15ms scoring on standard traffic while reserving RAG + LLM synthesis
          strictly for elevated-risk anomalies (score &gt;= 75).
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {LAYERS.map((layer) => {
          const Icon = layer.icon;
          return (
            <div key={layer.step} className="soc-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="h-8 w-8 rounded-lg border border-slate-200 bg-slate-50 dark:border-zinc-800 dark:bg-zinc-950 flex items-center justify-center">
                  <Icon className="w-4 h-4 text-slate-700 dark:text-zinc-300" />
                </div>
                <span className="text-[11px] font-mono text-slate-400 dark:text-zinc-500">
                  LAYER {layer.step}
                </span>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                  {layer.title}
                </h3>
                <div className="text-[11px] font-mono text-indigo-600 dark:text-indigo-400 mt-1">
                  {layer.stack}
                </div>
              </div>
              <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
                {layer.desc}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
