"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";

/** Change history slides in from the side, so it never takes a place in the main navigation. */
export function HistoryDrawer({
  open,
  onClose,
  children,
}: {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50">
      <div className="fade-in absolute inset-0 bg-ink/40" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="history-title"
        className="drawer-in absolute inset-y-0 right-0 flex w-full max-w-xl flex-col border-l border-rule bg-paper shadow-overlay"
      >
        <div className="flex items-center justify-between border-b border-rule bg-surface px-4 py-3 sm:px-5 sm:py-3.5">
          <h2 id="history-title" className="text-[18px] font-semibold text-ink">
            History
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close history"
            className="rounded-[var(--radius-control)] p-2 text-graphite hover:bg-sunk hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">{children}</div>
      </div>
    </div>
  );
}
