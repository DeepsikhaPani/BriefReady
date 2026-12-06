"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";

type DeliverView = "brief" | "checklist" | "share";

const VIEWS: Array<{ id: DeliverView; label: string }> = [
  { id: "brief", label: "Project brief" },
  { id: "checklist", label: "Checklist" },
  { id: "share", label: "Export & share" },
];

/** The three things you hand over: the brief, the build checklist, and the files or link for the client. */
export function DeliverSection({
  brief,
  checklist,
  share,
}: {
  brief: React.ReactNode;
  checklist: React.ReactNode;
  share: React.ReactNode;
}) {
  const [view, setView] = useState<DeliverView>("brief");

  return (
    <div className="space-y-5">
      <div role="tablist" aria-label="Brief and export" className="inline-flex rounded-[var(--radius-control)] border border-rule bg-sunk p-1">
        {VIEWS.map((v) => (
          <button
            key={v.id}
            type="button"
            role="tab"
            id={`deliver-tab-${v.id}`}
            aria-selected={view === v.id}
            aria-controls="deliver-panel"
            onClick={() => setView(v.id)}
            className={cn(
              "rounded-[calc(var(--radius-control)-2px)] px-3 py-1.5 text-[14px] font-medium whitespace-nowrap transition-all sm:px-4",
              view === v.id ? "bg-surface text-ink shadow-[0_1px_2px_rgb(0_0_0/0.08)]" : "text-graphite hover:text-ink"
            )}
          >
            {v.label}
          </button>
        ))}
      </div>
      <div id="deliver-panel" role="tabpanel" aria-labelledby={`deliver-tab-${view}`} key={view} className="ws-enter">
        {view === "brief" ? brief : view === "checklist" ? checklist : share}
      </div>
    </div>
  );
}
