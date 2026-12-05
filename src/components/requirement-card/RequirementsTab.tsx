"use client";

import { useState } from "react";
import { Quote, SearchCheck, Info } from "lucide-react";
import {
  RequirementCategory,
  RequirementItem,
  RequirementStatus,
} from "@/types/analysis";
import { PriorityBadge, StatusBadge } from "@/components/ui/StatusBadge";

interface RequirementsTabProps {
  requirements: RequirementItem[];
  onSelectEvidence: (
    evidence: string | null,
    label: string,
    verified: boolean
  ) => void;
}

export function RequirementsTab({
  requirements,
  onSelectEvidence,
}: RequirementsTabProps) {
  const [filter, setFilter] = useState<"all" | RequirementStatus>("all");

  const filtered =
    filter === "all"
      ? requirements
      : requirements.filter((r) => r.status === filter);

  // Group strictly by non-empty categories
  const grouped = new Map<RequirementCategory, RequirementItem[]>();
  for (const req of filtered) {
    const existing = grouped.get(req.category) ?? [];
    existing.push(req);
    grouped.set(req.category, existing);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(["all", "confirmed", "unclear"] as const).map((statusKey) => (
            <button
              key={statusKey}
              type="button"
              onClick={() => setFilter(statusKey)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                filter === statusKey
                  ? "bg-blue-600 text-white shadow-xs"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {statusKey === "all"
                ? `All (${requirements.length})`
                : statusKey === "confirmed"
                ? `Confirmed (${
                    requirements.filter((r) => r.status === "confirmed").length
                  })`
                : `Unclear (${
                    requirements.filter((r) => r.status === "unclear").length
                  })`}
            </button>
          ))}
        </div>
        <span className="text-xs text-slate-500">
          Click any card to trace its quote in the original request
        </span>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">
          No requirements match the selected filter.
        </div>
      ) : (
        <div className="space-y-5">
          {Array.from(grouped.entries()).map(([category, items]) => (
            <section key={category} className="space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {category} ({items.length})
              </h3>
              <div className="space-y-2.5">
                {items.map((req) => (
                  <div
                    key={req.id}
                    role="button"
                    tabIndex={0}
                    onClick={() =>
                      onSelectEvidence(
                        req.evidence,
                        req.title,
                        req.evidenceVerified
                      )
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSelectEvidence(
                          req.evidence,
                          req.title,
                          req.evidenceVerified
                        );
                      }
                    }}
                    className="cursor-pointer rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-blue-300 hover:shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-sm font-semibold text-slate-900">
                            {req.title}
                          </h4>
                          <StatusBadge status={req.status} />
                        </div>
                        <p className="text-xs leading-relaxed text-slate-600">
                          {req.description}
                        </p>
                      </div>
                      <PriorityBadge priority={req.priority} />
                    </div>

                    {req.evidence && req.evidenceVerified ? (
                      <div className="mt-3 flex items-start justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                        <div className="flex items-start gap-2">
                          <Quote
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600"
                            aria-hidden="true"
                          />
                          <span className="font-mono">
                            &ldquo;{req.evidence}&rdquo;
                          </span>
                        </div>
                        <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-blue-600">
                          <SearchCheck className="h-3 w-3" aria-hidden="true" />
                          Verified
                        </span>
                      </div>
                    ) : (
                      <div className="mt-3 flex items-center gap-2 rounded-lg border border-amber-100 bg-amber-50/60 px-3 py-2 text-xs text-amber-800">
                        <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          No direct supporting quotation found in original request.
                        </span>
                      </div>
                    )}

                    {req.reason && (
                      <p className="mt-2 text-xs text-slate-500">
                        <span className="font-semibold text-slate-700">
                          Note:{" "}
                        </span>
                        {req.reason}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
