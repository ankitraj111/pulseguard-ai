"use client";

import React, { useState } from "react";
import { Bot, Check, Code2, Copy, FileText, Mail, ShieldCheck, Zap } from "lucide-react";
import { CopilotActionPlan } from "@/lib/types";

interface CopilotActionCardProps {
  copilotTriggered: boolean;
  riskScore: number;
  copilotLatencyMs: number;
  actionPlan: CopilotActionPlan | null;
}

export function CopilotActionCard({
  copilotTriggered,
  riskScore,
  copilotLatencyMs,
  actionPlan,
}: CopilotActionCardProps) {
  const [copiedJson, setCopiedJson] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [viewMode, setViewMode] = useState<"brief" | "json">("brief");

  const handleCopyJson = () => {
    if (!actionPlan) return;
    navigator.clipboard.writeText(JSON.stringify(actionPlan, null, 2));
    setCopiedJson(true);
    setTimeout(() => setCopiedJson(false), 1800);
  };

  const handleCopyDraft = () => {
    if (!actionPlan) return;
    navigator.clipboard.writeText(actionPlan.customer_message);
    setCopiedMsg(true);
    setTimeout(() => setCopiedMsg(false), 1800);
  };

  if (!copilotTriggered || !actionPlan) {
    return (
      <div className="soc-card border-emerald-200 bg-emerald-50/70 dark:border-emerald-500/25 dark:bg-emerald-950/15 p-5 flex flex-col justify-between">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
              Cost-Aware Gatekeeper — Fast Path
            </h3>
          </div>
          <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30">
            0 LLM Tokens Used
          </span>
        </div>

        <div className="my-4 space-y-2">
          <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100 text-sm font-medium">
            <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>
              Risk score ({riskScore}/100) is below the Copilot threshold (&lt; 75).
            </span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            ChromaDB retrieval and LLM synthesis were bypassed to preserve the sub-15ms SLA and
            eliminate unnecessary token spend. LightGBM + SHAP returned the decision directly.
          </p>
        </div>

        <div className="pt-3 border-t border-emerald-200/80 dark:border-emerald-500/20 flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-400 font-mono">
          <span>Copilot Latency: 0.00 ms</span>
          <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
            BYPASSED_BY_GATEKEEPER
          </span>
        </div>
      </div>
    );
  }

  const isFreeze = actionPlan.action_type === "FREEZE_AND_ESCALATE";

  return (
    <div
      className={`soc-card p-5 space-y-3.5 ${
        isFreeze
          ? "border-rose-200 bg-rose-50/50 dark:border-rose-500/35 dark:bg-rose-950/15"
          : "border-amber-200 bg-amber-50/50 dark:border-amber-500/35 dark:bg-amber-950/15"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Bot className="w-4 h-4 text-sky-600 dark:text-cyan-400" />
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900 dark:text-slate-100">
            RAG + LLM Decision Copilot Plan
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-white border border-slate-200 text-sky-700 dark:bg-slate-950/80 dark:border-slate-700 dark:text-cyan-300">
            {actionPlan.provider} · {copilotLatencyMs.toFixed(1)} ms
          </span>
          <div className="inline-flex rounded-lg border border-slate-200 bg-white/80 dark:border-slate-700 dark:bg-slate-950/70 p-0.5 text-[11px]">
            <button
              onClick={() => setViewMode("brief")}
              className={`px-2 py-0.5 rounded-md transition ${
                viewMode === "brief"
                  ? "bg-slate-900 text-white dark:bg-slate-800 dark:text-slate-100"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              Brief
            </button>
            <button
              onClick={() => setViewMode("json")}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md transition ${
                viewMode === "json"
                  ? "bg-slate-900 text-white dark:bg-slate-800 dark:text-slate-100"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              <Code2 className="w-3 h-3" />
              JSON
            </button>
          </div>
          <button
            onClick={handleCopyJson}
            className="inline-flex items-center gap-1 text-[11px] font-mono px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 transition"
          >
            {copiedJson ? (
              <Check className="w-3 h-3 text-emerald-400" />
            ) : (
              <Copy className="w-3 h-3" />
            )}
            {copiedJson ? "Copied" : "JSON"}
          </button>
        </div>
      </div>

      {viewMode === "json" ? (
        <pre className="soc-card-inner p-3.5 text-[11px] font-mono text-sky-900 dark:text-cyan-200 overflow-x-auto leading-relaxed">
          {JSON.stringify(actionPlan, null, 2)}
        </pre>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="soc-card-inner p-3.5 space-y-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Action Type
              </span>
              <div
                className={`font-mono font-bold text-sm ${
                  isFreeze
                    ? "text-rose-600 dark:text-rose-400"
                    : "text-amber-700 dark:text-amber-300"
                }`}
              >
                {actionPlan.action_type}
              </div>
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                {actionPlan.reason_summary}
              </p>
            </div>

            <div className="soc-card-inner p-3.5 space-y-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Recommended SOC Step
              </span>
              <p className="text-slate-700 dark:text-slate-200 leading-relaxed">
                {actionPlan.recommended_step}
              </p>
            </div>
          </div>

          <div className="soc-card-inner p-3.5 text-xs space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-sky-700 dark:text-cyan-400">
                <Mail className="w-3 h-3" />
                Customer Message Draft (Retention-Aligned)
              </span>
              <button
                onClick={handleCopyDraft}
                className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded bg-slate-200/80 hover:bg-slate-300/80 text-slate-700 dark:bg-slate-800/80 dark:hover:bg-slate-700 dark:text-slate-300 transition"
              >
                {copiedMsg ? (
                  <Check className="w-2.5 h-2.5 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <Copy className="w-2.5 h-2.5" />
                )}
                {copiedMsg ? "Copied Draft" : "Copy Draft"}
              </button>
            </div>
            <p className="text-slate-700 dark:text-slate-200 italic leading-relaxed">
              &ldquo;{actionPlan.customer_message}&rdquo;
            </p>
          </div>
        </>
      )}

      {actionPlan.policy_citations.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <FileText className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
          <span className="text-[11px] text-slate-500 dark:text-slate-400 mr-1">
            Policy Citations:
          </span>
          {actionPlan.policy_citations.map((cite, i) => (
            <span
              key={i}
              className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 dark:bg-slate-950/80 dark:border-slate-800 dark:text-slate-300"
            >
              {cite}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
