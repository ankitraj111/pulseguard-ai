"use client";

import React, { useState } from "react";
import { Check, Code2, Copy, FileText, Mail, ShieldCheck, Zap } from "lucide-react";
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
      <div className="soc-card p-5 flex flex-col justify-between">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <h3 className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
              Autonomous Policy Copilot — Bypassed
            </h3>
          </div>
          <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/25">
            0 LLM Tokens
          </span>
        </div>

        <div className="my-3.5 flex items-start gap-2.5 text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
          <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          <span>
            Risk score <strong className="text-slate-900 dark:text-zinc-100">{riskScore}/100</strong>{" "}
            is below the escalation threshold (75). Policy retrieval and LLM synthesis were
            bypassed to protect SLA latency and avoid unnecessary token spend.
          </span>
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between text-[11px] font-mono text-slate-400 dark:text-zinc-500">
          <span>Copilot Overhead: 0.00 ms</span>
          <span className="text-emerald-600 dark:text-emerald-400">FAST_PATH_APPROVED</span>
        </div>
      </div>
    );
  }

  const isFreeze = actionPlan.action_type === "FREEZE_AND_ESCALATE";

  return (
    <div className="soc-card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={`h-2 w-2 rounded-full ${isFreeze ? "bg-rose-500" : "bg-amber-500"}`}
          />
          <h3 className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
            Policy Copilot Action Plan
          </h3>
          <span className="text-[11px] font-mono text-slate-400 dark:text-zinc-500">
            · {copilotLatencyMs.toFixed(1)} ms
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 dark:border-zinc-800 dark:bg-zinc-950 p-0.5 text-[11px]">
            <button
              onClick={() => setViewMode("brief")}
              className={`px-2.5 py-0.5 rounded-md transition ${
                viewMode === "brief"
                  ? "bg-white text-slate-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-100 font-medium"
                  : "text-slate-500 dark:text-zinc-400"
              }`}
            >
              Brief
            </button>
            <button
              onClick={() => setViewMode("json")}
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md transition ${
                viewMode === "json"
                  ? "bg-white text-slate-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-100 font-medium"
                  : "text-slate-500 dark:text-zinc-400"
              }`}
            >
              <Code2 className="w-3 h-3" />
              JSON
            </button>
          </div>
          <button
            onClick={handleCopyJson}
            className="inline-flex items-center gap-1 text-[11px] font-mono px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:bg-zinc-800 dark:text-zinc-200 transition"
          >
            {copiedJson ? (
              <Check className="w-3 h-3 text-emerald-500" />
            ) : (
              <Copy className="w-3 h-3" />
            )}
            {copiedJson ? "Copied" : "Copy"}
          </button>
        </div>
      </div>

      {viewMode === "json" ? (
        <pre className="soc-card-inner p-3.5 text-[11px] font-mono text-slate-800 dark:text-zinc-200 overflow-x-auto leading-relaxed">
          {JSON.stringify(actionPlan, null, 2)}
        </pre>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="soc-card-inner p-3.5 space-y-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                Enforcement Decision
              </span>
              <div
                className={`font-mono font-semibold text-xs ${
                  isFreeze
                    ? "text-rose-600 dark:text-rose-400"
                    : "text-amber-600 dark:text-amber-400"
                }`}
              >
                {actionPlan.action_type}
              </div>
              <p className="text-slate-600 dark:text-zinc-300 leading-relaxed">
                {actionPlan.reason_summary}
              </p>
            </div>

            <div className="soc-card-inner p-3.5 space-y-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                Recommended Analyst Runbook
              </span>
              <p className="text-slate-700 dark:text-zinc-200 leading-relaxed">
                {actionPlan.recommended_step}
              </p>
            </div>
          </div>

          <div className="soc-card-inner p-3.5 text-xs space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                <Mail className="w-3 h-3" />
                Customer Notification Draft
              </span>
              <button
                onClick={handleCopyDraft}
                className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:bg-zinc-800 dark:text-zinc-300 transition"
              >
                {copiedMsg ? (
                  <Check className="w-2.5 h-2.5 text-emerald-500" />
                ) : (
                  <Copy className="w-2.5 h-2.5" />
                )}
                {copiedMsg ? "Copied" : "Copy Draft"}
              </button>
            </div>
            <p className="text-slate-700 dark:text-zinc-300 italic leading-relaxed">
              &ldquo;{actionPlan.customer_message}&rdquo;
            </p>
          </div>
        </>
      )}

      {actionPlan.policy_citations.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <FileText className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500" />
          <span className="text-[11px] text-slate-500 dark:text-zinc-400 mr-1">Citations:</span>
          {actionPlan.policy_citations.map((cite, i) => (
            <span
              key={i}
              className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300"
            >
              {cite}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
