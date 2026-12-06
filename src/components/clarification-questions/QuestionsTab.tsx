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
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rule bg-surface p-4">
        <div>
          <h3 className="text-sm font-semibold text-ink">
            Risk-Prioritised Client Questions ({questions.length})
          </h3>
          <p className="text-xs text-graphite">
            Ordered by impact on scope, effort, timeline, cost, and feasibility. Ready to copy into an email or chat.
          </p>
        </div>
        <button
          type="button"
          onClick={handleCopyAll}
          disabled={questions.length === 0}
          className="inline-flex items-center gap-1.5 rounded-lg border border-rule bg-sunk px-3 py-1.5 text-xs font-semibold text-graphite transition hover:bg-sunk disabled:opacity-40"
        >
          <Copy className="h-3.5 w-3.5 text-action" aria-hidden="true" />
          Copy All Questions
        </button>
      </div>

      {questions.length === 0 ? (
        <div className="rounded-xl border border-rule bg-surface p-6 text-center text-sm text-graphite">
          No clarification questions needed.
        </div>
      ) : (
        <div className="space-y-3">
          {questions.map((q, index) => (
            <div
              key={q.id}
              className="rounded-xl border border-rule bg-surface p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-sunk text-[12px] font-bold text-graphite">
                    {index + 1}
                  </span>
                  <PriorityBadge priority={q.priority} />
                  <span className="rounded-md bg-sunk px-2 py-0.5 text-[12px] font-medium text-graphite">
                    {q.impactArea}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => handleCopyOne(q)}
                  className="inline-flex items-center gap-1 rounded-md border border-rule bg-surface px-2.5 py-1 text-xs font-medium text-graphite transition hover:bg-sunk"
                >
                  {copiedId === q.id ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-confirmed" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 text-graphite" aria-hidden="true" />
                      Copy
                    </>
                  )}
                </button>
              </div>

              <p className="mt-2.5 text-sm font-medium text-ink">
                {q.question}
              </p>

              <div className="mt-2.5 flex items-start gap-2 rounded-lg bg-sunk px-3 py-2 text-xs text-graphite">
                <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-graphite" aria-hidden="true" />
                <span>
                  <strong className="font-semibold text-graphite">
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
