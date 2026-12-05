"use client";

import { useState } from "react";
import { Copy, Check, ShieldAlert } from "lucide-react";
import { ClarificationQuestion } from "@/types/analysis";
import { PriorityBadge } from "@/components/ui/StatusBadge";
import { copyToClipboard, formatQuestionsText } from "@/lib/utils/export";

interface QuestionsTabProps {
  questions: ClarificationQuestion[];
  onFeedback: (type: "success" | "error", message: string) => void;
}

export function QuestionsTab({ questions, onFeedback }: QuestionsTabProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopyOne = async (q: ClarificationQuestion) => {
    const res = await copyToClipboard(q.question);
    if (res.ok) {
      setCopiedId(q.id);
      setTimeout(() => setCopiedId((prev) => (prev === q.id ? null : prev)), 2000);
      onFeedback("success", "Question copied to clipboard.");
    } else {
      onFeedback("error", res.error ?? "Failed to copy question.");
    }
  };

  const handleCopyAll = async () => {
    const text = formatQuestionsText(questions);
    const res = await copyToClipboard(text);
    if (res.ok) {
      onFeedback("success", "All clarification questions copied to clipboard.");
    } else {
      onFeedback("error", res.error ?? "Failed to copy questions.");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Risk-Prioritised Client Questions ({questions.length})
          </h3>
          <p className="text-xs text-slate-500">
            Ordered by impact on scope, effort, timeline, cost, and feasibility. Ready to copy into an email or chat.
          </p>
        </div>
        <button
          type="button"
          onClick={handleCopyAll}
          disabled={questions.length === 0}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-40"
        >
          <Copy className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
          Copy All Questions
        </button>
      </div>

      {questions.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">
          No clarification questions needed.
        </div>
      ) : (
        <div className="space-y-3">
          {questions.map((q, index) => (
            <div
              key={q.id}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-slate-100 text-[11px] font-bold text-slate-700">
                    {index + 1}
                  </span>
                  <PriorityBadge priority={q.priority} />
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                    {q.impactArea}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => handleCopyOne(q)}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  {copiedId === q.id ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                      Copy
                    </>
                  )}
                </button>
              </div>

              <p className="mt-2.5 text-sm font-medium text-slate-900">
                {q.question}
              </p>

              <div className="mt-2.5 flex items-start gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
                <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
                <span>
                  <strong className="font-semibold text-slate-700">
                    Why this matters:{" "}
                  </strong>
                  {q.whyItMatters}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
