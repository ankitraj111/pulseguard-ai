"use client";

import React from "react";
import { ArrowRight, Bot, Cpu, Database, Zap } from "lucide-react";
import { ScoreResponse } from "@/lib/types";

interface PipelineTraceStripProps {
  event: ScoreResponse;
}

export function PipelineTraceStrip({ event }: PipelineTraceStripProps) {
  const slaOk = event.latency_ms.ml_shap_ms < 15.0;

  return (
    <div className="soc-card p-3.5">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 items-stretch">
        {/* Stage 1: Feature Store */}
        <div className="soc-card-inner px-3.5 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-8 w-8 rounded-lg bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center shrink-0">
              <Database className="w-4 h-4 text-indigo-400" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                1. Feature Store
              </div>
              <div className="text-xs font-mono text-slate-100 whitespace-nowrap">
                {event.feature_store_backend} · vel={event.features_used.velocity}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs font-mono font-semibold text-indigo-300 tabular-nums">
              {event.latency_ms.feature_store_ms.toFixed(2)} ms
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-slate-600 hidden lg:block" />
          </div>
        </div>

        {/* Stage 2: LightGBM + SHAP */}
        <div className="soc-card-inner px-3.5 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-8 w-8 rounded-lg bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center shrink-0">
              <Cpu className="w-4 h-4 text-cyan-400" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                2. LightGBM + SHAP
              </div>
              <div className="text-xs font-mono text-slate-100 whitespace-nowrap">
                {event.risk_score}/100 ({(event.risk_probability * 100).toFixed(1)}%)
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`text-xs font-mono font-semibold px-2 py-0.5 rounded border tabular-nums ${
                slaOk
                  ? "bg-cyan-500/10 border-cyan-500/30 text-cyan-300"
                  : "bg-amber-500/10 border-amber-500/30 text-amber-300"
              }`}
            >
              {event.latency_ms.ml_shap_ms.toFixed(2)} ms
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-slate-600 hidden lg:block" />
          </div>
        </div>

        {/* Stage 3: Cost-Aware Gatekeeper */}
        <div
          className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-2 ${
            event.copilot_triggered
              ? "border-amber-500/35 bg-amber-950/20"
              : "border-emerald-500/30 bg-emerald-950/15"
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`h-8 w-8 rounded-lg border flex items-center justify-center shrink-0 ${
                event.copilot_triggered
                  ? "bg-amber-500/15 border-amber-500/30"
                  : "bg-emerald-500/15 border-emerald-500/30"
              }`}
            >
              {event.copilot_triggered ? (
                <Bot className="w-4 h-4 text-amber-300" />
              ) : (
                <Zap className="w-4 h-4 text-emerald-400" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                3. Gatekeeper (&gt;=75)
              </div>
              <div className="text-xs font-mono text-slate-100 whitespace-nowrap">
                {event.copilot_triggered ? "RAG Copilot Invoked" : "Fast-Path Bypassed"}
              </div>
            </div>
          </div>
          <span
            className={`text-xs font-mono font-semibold tabular-nums shrink-0 ${
              event.copilot_triggered ? "text-amber-300" : "text-emerald-400"
            }`}
          >
            {event.copilot_triggered ? `${event.latency_ms.copilot_ms.toFixed(1)} ms` : "0.00 ms"}
          </span>
        </div>
      </div>
    </div>
  );
}
