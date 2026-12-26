"use client";

import React, { useMemo, useState } from "react";
import { BookOpen, FileText, Search } from "lucide-react";
import { PolicyChunk } from "@/lib/types";

interface PolicyViewerProps {
  chunks: PolicyChunk[];
}

export function PolicyViewer({ chunks }: PolicyViewerProps) {
  const [query, setQuery] = useState("");
  const [sourceFilter, setSourceFilter] = useState<string>("all");

  const sources = useMemo(
    () => ["all", ...Array.from(new Set(chunks.map((c) => c.source)))],
    [chunks]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return chunks.filter((c) => {
      if (sourceFilter !== "all" && c.source !== sourceFilter) return false;
      if (!q) return true;
      return (
        c.section.toLowerCase().includes(q) ||
        c.content.toLowerCase().includes(q) ||
        c.source.toLowerCase().includes(q)
      );
    });
  }, [chunks, query, sourceFilter]);

  return (
    <div className="space-y-4">
      <div className="soc-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-sky-50 border border-sky-200 dark:bg-sky-500/15 dark:border-sky-500/30 flex items-center justify-center">
            <BookOpen className="w-4 h-4 text-sky-600 dark:text-sky-400" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Indexed Policy Knowledge Base
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {chunks.length} live policy sections retrieved by the RAG Decision Copilot when{" "}
              <code className="font-mono text-amber-700 dark:text-amber-300">risk_score &gt;= 75</code>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search rules (e.g. R-101, MFA)..."
              className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
            />
          </div>
          {sources.map((src) => (
            <button
              key={src}
              onClick={() => setSourceFilter(src)}
              className={`text-xs font-mono px-2.5 py-1.5 rounded-lg border transition ${
                sourceFilter === src
                  ? "border-sky-300 bg-sky-50 text-sky-700 dark:border-sky-500/40 dark:bg-sky-500/15 dark:text-sky-300"
                  : "border-slate-200 bg-white text-slate-600 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              {src}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((chunk) => (
          <div key={chunk.id} className="soc-card p-5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-sky-700 dark:bg-slate-950 dark:border-slate-800 dark:text-sky-300">
                <FileText className="w-3 h-3" />
                {chunk.source}
              </span>
              <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500">
                {chunk.id}
              </span>
            </div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {chunk.section}
            </h3>
            <pre className="whitespace-pre-wrap font-sans text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {chunk.content}
            </pre>
          </div>
        ))}
      </div>
    </div>
  );
}
