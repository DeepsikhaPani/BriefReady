"use client";

import { useEffect, useRef } from "react";
import { FileSearch, Info, X } from "lucide-react";

interface EvidencePanelProps {
  originalRequest: string;
  activeEvidence: string | null;
  activeLabel: string | null;
  noEvidenceMessage: string | null;
  onClearHighlight: () => void;
}

export function EvidencePanel({
  originalRequest,
  activeEvidence,
  activeLabel,
  noEvidenceMessage,
  onClearHighlight,
}: EvidencePanelProps) {
  const markRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (markRef.current) {
      markRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [activeEvidence]);

  const renderHighlightedText = () => {
    if (!activeEvidence) {
      return <span>{originalRequest}</span>;
    }

    const idx = originalRequest.indexOf(activeEvidence);
    if (idx === -1) {
      return <span>{originalRequest}</span>;
    }

    const before = originalRequest.slice(0, idx);
    const match = originalRequest.slice(idx, idx + activeEvidence.length);
    const after = originalRequest.slice(idx + activeEvidence.length);

    return (
      <>
        <span>{before}</span>
        <mark
          ref={markRef}
          className="rounded bg-[#dbe1ff] px-1 py-0.5 font-medium text-[#00174b] ring-2 ring-[#2563eb]/50"
        >
          {match}
        </mark>
        <span>{after}</span>
      </>
    );
  };

  return (
    <aside className="flex flex-col rounded-2xl border border-[#c3c6d7]/70 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.04)] lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)]">
      <div className="flex items-center justify-between gap-2 border-b border-[#c3c6d7]/50 px-4 py-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#eff4ff] text-[#2563eb]">
            <FileSearch className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-sm font-semibold text-[#0d1c2e]">
              Original Client Request
            </h2>
            <p className="text-[11px] text-[#434655]">
              Unchanged source text • Click any requirement to trace evidence
            </p>
          </div>
        </div>
        {(activeEvidence || noEvidenceMessage) && (
          <button
            type="button"
            onClick={onClearHighlight}
            className="inline-flex items-center gap-1 rounded-lg border border-[#c3c6d7]/70 bg-[#f8f9ff] px-2.5 py-1 text-[11px] font-medium text-[#434655] transition hover:bg-[#eff4ff] hover:text-[#0d1c2e]"
          >
            <X className="h-3 w-3" aria-hidden="true" />
            Clear
          </button>
        )}
      </div>

      {activeLabel && activeEvidence && (
        <div className="border-b border-[#2563eb]/15 bg-[#eff4ff] px-4 py-2 text-xs text-[#00174b]">
          <span className="font-semibold">Highlighting evidence for:</span>{" "}
          {activeLabel}
        </div>
      )}

      {noEvidenceMessage && (
        <div className="flex items-start gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
          <div>
            {activeLabel && (
              <p className="font-semibold">{activeLabel}</p>
            )}
            <p>{noEvidenceMessage}</p>
          </div>
        </div>
      )}

      <div className="overflow-y-auto p-4">
        <div className="whitespace-pre-wrap rounded-xl border border-[#c3c6d7]/40 bg-[#f8f9ff] p-4 font-mono text-xs leading-relaxed text-[#0d1c2e] sm:text-[13px]">
          {renderHighlightedText()}
        </div>
      </div>
    </aside>
  );
}
