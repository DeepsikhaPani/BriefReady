"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/cn";
import type { RequirementItem, RequirementStatus } from "@/types/analysis";
import {
  findUncoveredSentences,
  resolveEvidenceRanges,
  segmentSource,
  type EvidenceRange,
} from "@/lib/analysis/evidence-spans";
import { scrollBehavior, statusLabel } from "@/components/workspace/parts";

interface EvidencePanelProps {
  /** The client's message, exactly as pasted. */
  source: string;
  requirements: RequirementItem[];
  /** The requirement being looked at (open row or hovered row). Its quote is highlighted. */
  activeId: string | null;
  onSelectRequirement: (id: string) => void;
  className?: string;
}

/** Underline style per status, so status is readable without colour. */
const UNDERLINE: Record<RequirementStatus, string> = {
  confirmed: "decoration-confirmed decoration-solid",
  unclear: "decoration-unclear decoration-wavy",
  missing: "decoration-missing decoration-dashed",
};

/**
 * The client's whole message beside the requirements. Every quoted span is underlined by the
 * status of the requirement it backs; selecting a span opens that requirement, and opening a
 * requirement lights up its span. Sentences nothing quotes can be shown on request.
 */
export function EvidencePanel({ source, requirements, activeId, onSelectRequirement, className }: EvidencePanelProps) {
  const [showUncovered, setShowUncovered] = useState(false);
  const activeRef = useRef<HTMLElement | null>(null);

  const located = useMemo(() => resolveEvidenceRanges(source, requirements), [source, requirements]);
  const uncovered = useMemo(() => findUncoveredSentences(source, located), [source, located]);
  const segments = useMemo(() => {
    const base = segmentSource(source, located);
    if (!showUncovered || uncovered.length === 0) return base.map((s) => ({ ...s, uncovered: false }));
    // Split plain runs further at uncovered-sentence boundaries.
    const cuts = new Set<number>();
    uncovered.forEach((u) => {
      cuts.add(u.start);
      cuts.add(u.end);
    });
    const out: Array<(typeof base)[number] & { uncovered: boolean }> = [];
    for (const seg of base) {
      const inner = [...cuts].filter((c) => c > seg.start && c < seg.end).sort((a, b) => a - b);
      const points = [seg.start, ...inner, seg.end];
      for (let i = 0; i < points.length - 1; i++) {
        const piece: EvidenceRange = { start: points[i], end: points[i + 1] };
        out.push({
          ...seg,
          ...piece,
          text: source.slice(piece.start, piece.end),
          uncovered: seg.reqIds.length === 0 && uncovered.some((u) => u.start <= piece.start && piece.end <= u.end),
        });
      }
    }
    return out;
  }, [source, located, uncovered, showUncovered]);

  const byId = useMemo(() => new Map(requirements.map((r) => [r.id, r])), [requirements]);
  const quotedCount = located.length;

  useEffect(() => {
    if (!activeId) return;
    activeRef.current?.scrollIntoView({ behavior: scrollBehavior(), block: "nearest" });
  }, [activeId]);

  const activeStart = activeId ? segments.find((s) => s.reqIds.includes(activeId))?.start : undefined;

  return (
    <aside
      aria-labelledby="evidence-heading"
      className={cn(
        "flex flex-col overflow-hidden rounded-[var(--radius-panel)] border border-rule bg-surface lg:sticky lg:top-[72px] lg:max-h-[calc(100vh-170px)]",
        className
      )}
    >
      <div className="border-b border-rule px-4 py-3">
        <h2 id="evidence-heading" className="text-[16px] font-semibold text-ink">
          The client&apos;s message
        </h2>
        <p className="mt-0.5 text-[14px] text-graphite">
          {quotedCount} quote{quotedCount === 1 ? "" : "s"} linked. Select underlined text to open its requirement.
        </p>
      </div>

      <div
        tabIndex={0}
        aria-label="Client message text"
        className="font-serif-display max-h-[60vh] min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 outline-none focus-visible:ring-2 focus-visible:ring-action focus-visible:ring-inset lg:max-h-none text-[16px] leading-[1.75] whitespace-pre-wrap text-ink">
        {segments.map((seg) => {
          if (seg.reqIds.length === 0 || !seg.status) {
            return (
              <span
                key={`${seg.start}-${seg.end}`}
                className={cn(seg.uncovered && "rounded-sm bg-sunk outline-1 outline-dotted outline-rule-strong")}
              >
                {seg.text}
              </span>
            );
          }
          const isActive = activeId !== null && seg.reqIds.includes(activeId);
          const primary = isActive ? activeId! : seg.reqIds[0];
          const titles = seg.reqIds
            .map((id) => byId.get(id))
            .filter(Boolean)
            .map((r) => `${r!.title} (${statusLabel(r!.status)})`)
            .join(", ");
          const attachRef = isActive && seg.start === activeStart;
          return (
            <button
              key={`${seg.start}-${seg.end}`}
              type="button"
              ref={
                attachRef
                  ? (el) => {
                      activeRef.current = el;
                    }
                  : undefined
              }
              onClick={() => onSelectRequirement(primary)}
              aria-label={`${seg.text.trim()}. Backs: ${titles}`}
              aria-pressed={isActive}
              title={titles}
              className={cn(
                "inline cursor-pointer rounded-sm text-left whitespace-pre-wrap underline decoration-2 underline-offset-[5px] transition-colors hover:bg-sunk",
                UNDERLINE[seg.status],
                isActive && `mark mark-${seg.status} mark-sweep`
              )}
            >
              {seg.text}
            </button>
          );
        })}
      </div>

      <div className="space-y-2 border-t border-rule px-4 py-3 text-[14px] text-graphite">
        {uncovered.length > 0 && (
          <button
            type="button"
            onClick={() => setShowUncovered((s) => !s)}
            aria-pressed={showUncovered}
            className="inline-flex items-center gap-1.5 font-medium text-ink hover:underline"
          >
            {showUncovered ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
            {showUncovered ? "Hide" : "Show"} {uncovered.length} sentence{uncovered.length === 1 ? "" : "s"} with no requirement
          </button>
        )}
        <p className="flex flex-wrap gap-x-3 gap-y-1" aria-label="Underline key">
          <span className="underline decoration-confirmed decoration-solid decoration-2 underline-offset-4">Confirmed</span>
          <span className="underline decoration-unclear decoration-wavy decoration-2 underline-offset-4">Unclear</span>
          <span className="underline decoration-missing decoration-dashed decoration-2 underline-offset-4">Missing</span>
        </p>
      </div>
    </aside>
  );
}
