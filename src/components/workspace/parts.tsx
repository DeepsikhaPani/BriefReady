import { cn } from "@/lib/cn";
import type { RequirementStatus } from "@/types/analysis";

export type WorkspaceSection = "request" | "summary" | "requirements" | "questions" | "deliver";

export const SECTION_LABELS: Record<WorkspaceSection, string> = {
  request: "Request",
  summary: "Summary",
  requirements: "Requirements",
  questions: "Questions",
  deliver: "Brief & export",
};

const DOT: Record<RequirementStatus, string> = {
  confirmed: "bg-confirmed",
  unclear: "bg-unclear",
  missing: "bg-missing",
};

export function StatusDot({ status, className }: { status: RequirementStatus; className?: string }) {
  return <span aria-hidden="true" className={cn("inline-block h-2 w-2 shrink-0 rounded-full", DOT[status], className)} />;
}

/**
 * Shows the client's own words around a quote, with the quote marked.
 * Keeps the reader in place instead of sending them to a separate evidence panel.
 */
export function QuoteInContext({
  source,
  quote,
  status,
  radius = 90,
}: {
  source: string;
  quote: string | null;
  status: RequirementStatus;
  radius?: number;
}) {
  if (!quote) return null;
  const idx = source.indexOf(quote);
  if (idx === -1) {
    return (
      <blockquote className="font-serif-display border-l-2 border-rule-strong pl-3 text-[16px] leading-relaxed text-ink">
        &ldquo;{quote}&rdquo;
      </blockquote>
    );
  }
  const start = Math.max(0, idx - radius);
  const end = Math.min(source.length, idx + quote.length + radius);
  const before = source.slice(start, idx);
  const after = source.slice(idx + quote.length, end);
  return (
    <blockquote className="font-serif-display border-l-2 border-rule-strong pl-3 text-[16px] leading-relaxed text-graphite">
      {start > 0 && "…"}
      {before}
      <mark className={cn("mark text-ink", `mark-${status}`)}>{quote}</mark>
      {after}
      {end < source.length && "…"}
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
