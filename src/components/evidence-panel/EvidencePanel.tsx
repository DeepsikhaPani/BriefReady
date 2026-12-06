"use client";

import { useEffect, useRef } from "react";
import { Info, X } from "lucide-react";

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
          key={activeEvidence}
          ref={markRef}
          className="mark mark-confirmed mark-sweep"
        >
          {match}
        </mark>
        <span>{after}</span>
      </>
    );
  };

  return (
    <aside
      aria-labelledby="evidence-heading"
      className="flex flex-col rounded-xl border border-rule bg-surface lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)]"
    >
      <div className="flex items-start justify-between gap-2 border-b border-rule px-5 py-4">
        <div>
          <h2 id="evidence-heading" className="text-[16px] font-semibold text-ink">
            The client&apos;s words
          </h2>
          <p className="mt-0.5 text-[13px] text-graphite">
            Unedited. Select a requirement to see the line it came from.
          </p>
        </div>
        {(activeEvidence || noEvidenceMessage) && (
          <button
            type="button"
            onClick={onClearHighlight}
            className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[13px] font-medium text-graphite transition-colors hover:bg-sunk hover:text-ink"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            Clear
          </button>
        )}
      </div>

      {activeLabel && activeEvidence && (
        <p className="border-b border-rule px-5 py-2.5 text-[13px] text-graphite">
          Quoted for <span className="font-semibold text-ink">{activeLabel}</span>
        </p>
      )}

      {noEvidenceMessage && (
        <div className="flex items-start gap-2 border-b border-rule bg-unclear-wash px-5 py-3 text-[13px] text-unclear">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <div>
            {activeLabel && <p className="font-semibold">{activeLabel}</p>}
            <p>{noEvidenceMessage}</p>
          </div>
        </div>
      )}

      <div className="overflow-y-auto px-5 py-5">
        {originalRequest.trim() ? (
          <p className="font-serif-display text-[17px] leading-[1.7] whitespace-pre-wrap text-ink">
            {renderHighlightedText()}
          </p>
        ) : (
          <p className="text-[14px] text-graphite">The request you paste will appear here, word for word.</p>
        )}
      </div>
    </aside>
  );
}
