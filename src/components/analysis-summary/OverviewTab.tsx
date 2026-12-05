"use client";

import { AlertTriangle, HelpCircle, SearchCheck, ArrowUpRight } from "lucide-react";
import { AnalysisResult } from "@/types/analysis";
import { PriorityBadge } from "@/components/ui/StatusBadge";

interface OverviewTabProps {
  analysis: AnalysisResult;
  onSelectEvidence: (evidence: string | null, label: string, verified: boolean) => void;
}

export function OverviewTab({ analysis, onSelectEvidence }: OverviewTabProps) {
  return (
    <div className="space-y-6">
      {/* Executive Snapshot */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <h3 className="text-base font-semibold text-slate-900">
          {analysis.projectTitle}
        </h3>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
          {analysis.projectSummary}
        </p>
      </section>

      {/* Ambiguity & Scope Gap Analysis */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-slate-900">
              Ambiguity &amp; Vague Wording Detected ({analysis.ambiguities.length})
            </h3>
          </div>
          <span className="text-xs text-slate-500">
            Click an item to highlight in original request
          </span>
        </div>

        {analysis.ambiguities.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
            No obvious vague expressions were detected in the request.
          </div>
        ) : (
          <div className="space-y-3">
            {analysis.ambiguities.map((amb) => (
              <div
                key={amb.id}
                onClick={() =>
                  onSelectEvidence(
                    amb.phraseVerified ? amb.phrase : null,
                    `Ambiguity: "${amb.phrase}"`,
                    amb.phraseVerified
                  )
                }
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelectEvidence(
                      amb.phraseVerified ? amb.phrase : null,
                      `Ambiguity: "${amb.phrase}"`,
                      amb.phraseVerified
                    );
                  }
                }}
                className="cursor-pointer rounded-xl border border-amber-200/80 bg-white p-4 shadow-xs transition hover:border-amber-300 hover:bg-amber-50/20 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-amber-100 px-2 py-0.5 font-mono text-xs font-semibold text-amber-900">
                      &ldquo;{amb.phrase}&rdquo;
                    </span>
                    {amb.phraseVerified && (
                      <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-blue-600">
                        <SearchCheck className="h-3 w-3" aria-hidden="true" />
                        Trace in source
                      </span>
                    )}
                  </div>
                  <PriorityBadge priority={amb.priority} />
                </div>

                <dl className="mt-3 space-y-1.5 text-xs text-slate-700">
                  <div>
                    <dt className="inline font-semibold text-slate-800">Issue: </dt>
                    <dd className="inline">{amb.issue}</dd>
                  </div>
                  <div>
                    <dt className="inline font-semibold text-slate-800">
                      Clarification needed:{" "}
                    </dt>
                    <dd className="inline">{amb.clarification}</dd>
                  </div>
                  <div className="rounded-lg bg-slate-50 px-3 py-2 text-slate-700">
                    <dt className="font-semibold text-slate-800">
                      Suggested client question:
                    </dt>
                    <dd className="mt-0.5 flex items-start gap-1">
                      <ArrowUpRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600" aria-hidden="true" />
                      <span>{amb.question}</span>
                    </dd>
                  </div>
                </dl>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Missing Decisions */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <HelpCircle className="h-4 w-4 text-rose-600" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-slate-900">
            Missing Decisions &amp; Scope Gaps ({analysis.missingInformation.length})
          </h3>
        </div>

        {analysis.missingInformation.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
            No critical missing decisions were flagged.
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {analysis.missingInformation.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <h4 className="text-sm font-semibold text-slate-900">
                    {item.field}
                  </h4>
                  <PriorityBadge priority={item.priority} />
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  {item.reason}
                </p>
                <p className="mt-2.5 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-800">
                  <span className="font-semibold">Ask: </span>
                  {item.question}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
