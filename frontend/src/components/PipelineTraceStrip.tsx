"use client";

import React from "react";
import { ScoreResponse } from "@/lib/types";

interface PipelineTraceStripProps {
  event: ScoreResponse;
}

export function PipelineTraceStrip({ event }: PipelineTraceStripProps) {
  const slaOk = event.latency_ms.ml_shap_ms < 15.0;
  const slaUsagePct = Math.min(100, (event.latency_ms.ml_shap_ms / 15.0) * 100);

  return (
    <div className="soc-card p-4">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-center">
        <div className="flex items-center justify-between md:block border-b md:border-b-0 md:border-r border-slate-100 dark:border-zinc-800 pb-2.5 md:pb-0 md:pr-4">
          <div className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
            1. Feature Store
          </div>
          <div className="flex items-baseline gap-2 mt-0.5">
            <span className="text-sm font-semibold font-mono text-slate-900 dark:text-zinc-100 tabular-nums">
              {event.latency_ms.feature_store_ms.toFixed(2)} ms
            </span>
            <span className="text-[11px] font-mono text-slate-400 dark:text-zinc-500">
              {event.feature_store_backend}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between md:block border-b md:border-b-0 md:border-r border-slate-100 dark:border-zinc-800 pb-2.5 md:pb-0 md:pr-4">
          <div className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
            2. ML + SHAP Inference
          </div>
          <div className="flex items-baseline gap-2 mt-0.5">
            <span className="text-sm font-semibold font-mono text-slate-900 dark:text-zinc-100 tabular-nums">
              {event.latency_ms.ml_shap_ms.toFixed(2)} ms
            </span>
            <span
              className={`text-[11px] font-mono ${
                slaOk ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600"
              }`}
            >
              {slaOk ? "Within 15ms SLA" : "Above 15ms"}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between md:block border-b md:border-b-0 md:border-r border-slate-100 dark:border-zinc-800 pb-2.5 md:pb-0 md:pr-4">
          <div className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
            3. Policy Copilot Gate
          </div>
          <div className="flex items-baseline gap-2 mt-0.5">
            <span className="text-sm font-semibold font-mono text-slate-900 dark:text-zinc-100 tabular-nums">
              {event.copilot_triggered ? `${event.latency_ms.copilot_ms.toFixed(1)} ms` : "0.00 ms"}
            </span>
            <span
              className={`text-[11px] font-medium ${
                event.copilot_triggered
                  ? "text-amber-600 dark:text-amber-400"
                  : "text-emerald-600 dark:text-emerald-400"
              }`}
            >
              {event.copilot_triggered ? "Policy Invoked" : "Fast-Path Bypassed"}
            </span>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between text-[11px] mb-1.5">
            <span className="font-medium text-slate-500 dark:text-zinc-400">SLA Budget</span>
            <span className="font-mono text-slate-700 dark:text-zinc-300 tabular-nums">
              {Math.max(0, 100 - slaUsagePct).toFixed(0)}% free
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                slaOk ? "bg-indigo-600 dark:bg-indigo-400" : "bg-amber-500"
              }`}
              style={{ width: `${Math.max(3, slaUsagePct)}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
