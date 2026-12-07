import { CircleCheck, CircleDashed, CircleHelp } from "lucide-react";
import { cn } from "@/lib/cn";
import type { RequirementStatus } from "@/types/analysis";
import { locateEvidence } from "@/lib/analysis/evidence-spans";
import { STAGE_LABELS, type Stage } from "@/lib/workspace/stages";

export type WorkspaceSection = Stage;

export const SECTION_LABELS: Record<WorkspaceSection, string> = STAGE_LABELS;

const STATUS_META: Record<RequirementStatus, { label: string; icon: typeof CircleCheck; ink: string; chip: string }> = {
  confirmed: { label: "Confirmed", icon: CircleCheck, ink: "text-confirmed", chip: "bg-confirmed-wash text-confirmed" },
  unclear: { label: "Unclear", icon: CircleHelp, ink: "text-unclear", chip: "bg-unclear-wash text-unclear" },
  missing: { label: "Missing", icon: CircleDashed, ink: "text-missing", chip: "bg-missing-wash text-missing" },
};

export function statusLabel(status: RequirementStatus): string {
  return STATUS_META[status].label;
}

/**
 * Status as a shape, not only a colour: each status has its own icon, so it reads without
 * colour vision. Pass `label` to show the word too.
 */
export function StatusDot({ status, className, label = false }: { status: RequirementStatus; className?: string; label?: boolean }) {
  const meta = STATUS_META[status];
  const Icon = meta.icon;
  if (label) return <StatusChip status={status} className={className} />;
  return (
    <span className={cn("inline-flex shrink-0", meta.ink, className)} title={meta.label}>
      <Icon className="h-4 w-4" aria-hidden="true" />
      <span className="sr-only">{meta.label}</span>
    </span>
  );
}

export function StatusChip({ status, className }: { status: RequirementStatus; className?: string }) {
  const meta = STATUS_META[status];
  const Icon = meta.icon;
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[14px] font-semibold", meta.chip, className)}>
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {meta.label}
    </span>
  );
}

/** Smooth scrolling only for people who haven't asked the system for less motion. */
export function scrollBehavior(): ScrollBehavior {
  if (typeof window === "undefined" || !window.matchMedia) return "auto";
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
}

/**
 * Shows the client's own words around a quote, with the quote marked.
 * Keeps the reader in place instead of sending them to a separate evidence panel.
 */
export function QuoteInContext({
  source,
  quote,
  status,
  start,
  end,
  radius = 90,
}: {
  source: string;
  quote: string | null;
  status: RequirementStatus;
  /** Stored position of the quote; used so a repeated phrase shows the right occurrence. */
  start?: number;
  end?: number;
  radius?: number;
}) {
  if (!quote) return null;
  const range = locateEvidence(source, quote, [], { start, end });
  const idx = range ? range.start : -1;
  if (idx === -1) {
    return (
      <blockquote className="font-serif-display border-l-2 border-rule-strong pl-3 text-[16px] leading-relaxed text-ink">
        &ldquo;{quote}&rdquo;
      </blockquote>
    );
  }
  const quoteEnd = range!.end;
  const from = Math.max(0, idx - radius);
  const to = Math.min(source.length, quoteEnd + radius);
  const before = source.slice(from, idx);
  const after = source.slice(quoteEnd, to);
  return (
    <blockquote className="font-serif-display border-l-2 border-rule-strong pl-3 text-[16px] leading-relaxed text-graphite">
      {from > 0 && "…"}
      {before}
      <mark className={cn("mark text-ink", `mark-${status}`)}>{source.slice(idx, quoteEnd)}</mark>
      {after}
      {to < source.length && "…"}
    </blockquote>
  );
}

/** A thin progress meter whose fill animates when the value changes. */
export function Meter({ value, label, className }: { value: number; label: string; className?: string }) {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      className={cn("h-1.5 w-full overflow-hidden rounded-full bg-sunk", className)}
    >
      <div className="meter-fill h-full rounded-full bg-action" style={{ width: `${pct}%` }} />
    </div>
  );
}

export function SectionIntro({ title, children, actions }: { title: string; children: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-[62ch]">
        <h1 className="text-[24px] leading-tight font-semibold tracking-[-0.015em] text-ink">{title}</h1>
        <p className="mt-1.5 text-[15px] leading-relaxed text-graphite">{children}</p>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="rounded-[var(--radius-panel)] border border-dashed border-rule-strong bg-surface px-6 py-10 text-center">
      <p className="text-[16px] font-semibold text-ink">{title}</p>
      <p className="mx-auto mt-1 max-w-[46ch] text-[15px] text-graphite">{children}</p>
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}
