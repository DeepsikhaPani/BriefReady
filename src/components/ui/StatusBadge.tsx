import { CheckCircle2, AlertTriangle, HelpCircle, PenLine } from "lucide-react";
import { PriorityLevel, RequirementStatus } from "@/types/analysis";

export function StatusBadge({ status }: { status: RequirementStatus }) {
  if (status === "confirmed") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
        Confirmed
      </span>
    );
  }
  if (status === "unclear") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800">
        <AlertTriangle className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
        Unclear
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-800">
      <HelpCircle className="h-3.5 w-3.5 text-rose-600" aria-hidden="true" />
      Missing
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: PriorityLevel }) {
  if (priority === "high") {
    return (
      <span className="inline-flex items-center rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-700">
        High Priority
      </span>
    );
  }
  if (priority === "medium") {
    return (
      <span className="inline-flex items-center rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700">
        Medium Priority
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
      Low Priority
    </span>
  );
}

export function ProvenanceBadge({
  source,
  analysisMode,
}: {
  source: "extracted" | "to_be_confirmed" | "user_edited" | "user_added";
  analysisMode: "ai" | "fallback";
}) {
  if (source === "user_edited") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-800">
        <PenLine className="h-3 w-3" aria-hidden="true" />
        User-Edited (Modified from original)
      </span>
    );
  }
  if (source === "user_added") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-800">
        <PenLine className="h-3 w-3" aria-hidden="true" />
        User-Added
      </span>
    );
  }
  if (source === "to_be_confirmed") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
        <HelpCircle className="h-3 w-3" aria-hidden="true" />
        To be confirmed
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800">
      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
      {analysisMode === "ai"
        ? "AI-Extracted (Confirmed)"
        : "Heuristic-Extracted (Confirmed)"}
    </span>
  );
}
