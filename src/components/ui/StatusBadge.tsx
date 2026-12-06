import { PenLine } from "lucide-react";
import { PriorityLevel, RequirementStatus } from "@/types/analysis";

const STATUS_STYLE: Record<RequirementStatus, { label: string; chip: string; dot: string }> = {
  confirmed: { label: "Confirmed", chip: "bg-confirmed-fill text-confirmed", dot: "bg-confirmed" },
  unclear: { label: "Unclear", chip: "bg-unclear-fill text-unclear", dot: "bg-unclear" },
  missing: { label: "Missing", chip: "bg-missing-fill text-missing", dot: "bg-missing" },
};

export function StatusBadge({ status }: { status: RequirementStatus }) {
  const s = STATUS_STYLE[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${s.chip}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} aria-hidden="true" />
      {s.label}
    </span>
  );
}

const PRIORITY_STYLE: Record<PriorityLevel, { label: string; cls: string }> = {
  high: { label: "High priority", cls: "border-missing/45 text-missing" },
  medium: { label: "Medium priority", cls: "border-unclear/45 text-unclear" },
  low: { label: "Low priority", cls: "border-rule-strong text-graphite" },
};

export function PriorityBadge({ priority }: { priority: PriorityLevel }) {
  const p = PRIORITY_STYLE[priority];
  return (
    <span
      className={`inline-flex items-center rounded-[var(--radius-control)] border px-2 py-0.5 text-[12px] font-semibold ${p.cls}`}
    >
      {p.label}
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
  const base =
    "inline-flex items-center gap-1 rounded-[var(--radius-control)] border px-2 py-0.5 text-[12px] font-medium";

  if (source === "user_edited" || source === "user_added") {
    return (
      <span className={`${base} border-action/40 bg-action-soft text-action`}>
        <PenLine className="h-3 w-3" aria-hidden="true" />
        {source === "user_edited" ? "Edited by you" : "Added by you"}
      </span>
    );
  }
  if (source === "to_be_confirmed") {
    return <span className={`${base} border-rule-strong text-graphite`}>To be confirmed</span>;
  }
  return (
    <span className={`${base} border-confirmed/35 text-confirmed`}>
      {analysisMode === "ai" ? "From the request (AI)" : "From the request (rules)"}
    </span>
  );
}
