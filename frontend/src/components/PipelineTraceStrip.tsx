"use client";

import React from "react";
import { ArrowRight, Bot, Cpu, Database, Zap } from "lucide-react";
import { ScoreResponse } from "@/lib/types";

interface PipelineTraceStripProps {
  event: ScoreResponse;
}

export function PipelineTraceStrip({ event }: PipelineTraceStripProps) {
  const slaOk = event.latency_ms.ml_shap_ms < 15.0;
  const slaUsagePct = Math.min(100, (event.latency_ms.ml_shap_ms / 15.0) * 100);

  return (
    <div className="soc-card p-3.5 space-y-2.5">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 items-stretch">
        {/* Stage 1: Feature Store */}
        <div className="soc-card-inner px-3.5 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-8 w-8 rounded-lg bg-indigo-50 border border-indigo-200 dark:bg-indigo-500/15 dark:border-indigo-500/30 flex items-center justify-center shrink-0">
              <Database className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                1. Feature Store
              </div>
              <div className="text-xs font-mono text-slate-900 dark:text-slate-100 whitespace-nowrap">
                {event.feature_store_backend} · vel={event.features_used.velocity}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs font-mono font-semibold text-indigo-600 dark:text-indigo-300 tabular-nums">
              {event.latency_ms.feature_store_ms.toFixed(2)} ms
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-slate-400 dark:text-slate-600 hidden lg:block" />
          </div>
        </div>

        {/* Stage 2: LightGBM + SHAP */}
        <div className="soc-card-inner px-3.5 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-8 w-8 rounded-lg bg-sky-50 border border-sky-200 dark:bg-cyan-500/15 dark:border-cyan-500/30 flex items-center justify-center shrink-0">
              <Cpu className="w-4 h-4 text-sky-600 dark:text-cyan-400" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                2. LightGBM + SHAP
              </div>
              <div className="text-xs font-mono text-slate-900 dark:text-slate-100 whitespace-nowrap">
                {event.risk_score}/100 ({(event.risk_probability * 100).toFixed(1)}%)
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`text-xs font-mono font-semibold px-2 py-0.5 rounded border tabular-nums ${
                slaOk
                  ? "bg-sky-50 border-sky-200 text-sky-700 dark:bg-cyan-500/10 dark:border-cyan-500/30 dark:text-cyan-300"
                  : "bg-amber-50 border-amber-200 text-amber-700 dark:bg-amber-500/10 dark:border-amber-500/30 dark:text-amber-300"
              }`}
            >
              {event.latency_ms.ml_shap_ms.toFixed(2)} ms
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-slate-400 dark:text-slate-600 hidden lg:block" />
          </div>
        </div>

        {/* Stage 3: Cost-Aware Gatekeeper */}
        <div
          className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-2 ${
            event.copilot_triggered
              ? "border-amber-200 bg-amber-50/70 dark:border-amber-500/35 dark:bg-amber-950/20"
              : "border-emerald-200 bg-emerald-50/70 dark:border-emerald-500/30 dark:bg-emerald-950/15"
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`h-8 w-8 rounded-lg border flex items-center justify-center shrink-0 ${
                event.copilot_triggered
                  ? "bg-amber-100 border-amber-300 dark:bg-amber-500/15 dark:border-amber-500/30"
                  : "bg-emerald-100 border-emerald-300 dark:bg-emerald-500/15 dark:border-emerald-500/30"
              }`}
            >
              {event.copilot_triggered ? (
                <Bot className="w-4 h-4 text-amber-700 dark:text-amber-300" />
              ) : (
                <Zap className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                3. Gatekeeper (&gt;=75)
              </div>
              <div className="text-xs font-mono text-slate-900 dark:text-slate-100 whitespace-nowrap">
                {event.copilot_triggered ? "RAG Copilot Invoked" : "Fast-Path Bypassed"}
              </div>
            </div>
          </div>
          <span
            className={`text-xs font-mono font-semibold tabular-nums shrink-0 ${
              event.copilot_triggered
                ? "text-amber-700 dark:text-amber-300"
                : "text-emerald-700 dark:text-emerald-400"
            }`}
          >
            {event.copilot_triggered ? `${event.latency_ms.copilot_ms.toFixed(1)} ms` : "0.00 ms"}
          </span>
        </div>
      </div>

      {/* 15ms SLA Budget Meter */}
      <div className="flex items-center gap-3 px-1 pt-0.5 text-[10px] font-mono text-slate-500 dark:text-slate-400">
        <span className="whitespace-nowrap">15ms ML+SHAP SLA Budget:</span>
        <div className="flex-1 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              slaOk ? "bg-sky-500 dark:bg-cyan-400" : "bg-amber-500"
            }`}
            style={{ width: `${Math.max(2, slaUsagePct)}%` }}
          />
        </div>
        <span className="whitespace-nowrap tabular-nums">
          {event.latency_ms.ml_shap_ms.toFixed(2)} / 15.00 ms ({Math.max(0, 100 - slaUsagePct).toFixed(0)}% headroom)
        </span>
      </div>
    </div>
  );
}
