"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown, FolderKanban, LayoutGrid, Plus } from "lucide-react";
import { cn } from "@/lib/cn";
import type { WorkspaceProject } from "@/types/project";
import { projectStatusLabel, relativeTime } from "@/lib/workspace/stages";

/** Always-visible project picker in the header: the recent projects, a new one, or the full list. */
export function ProjectSwitcher({
  projects,
  active,
  onSelect,
  onNew,
  onShowAll,
}: {
  projects: WorkspaceProject[];
  active: WorkspaceProject;
  onSelect: (id: string) => void;
  onNew: () => void;
  onShowAll: () => void;
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const recent = [...projects]
    .sort((a, b) => (b.lastAccessedAt ?? "").localeCompare(a.lastAccessedAt ?? ""))
    .slice(0, 6);

  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) buttonRef.current?.focus();
  };

  const onMenuKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(e.currentTarget.querySelectorAll<HTMLElement>("[role=menuitem]"));
    const i = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      items[(i + 1) % items.length]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      items[(i - 1 + items.length) % items.length]?.focus();
    } else if (e.key === "Tab") {
      setOpen(false);
    }
  };

  return (
    <div ref={wrapRef} className="relative min-w-0">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" && !open) {
            e.preventDefault();
            setOpen(true);
          }
        }}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={`Project: ${active.name}. Switch project`}
        className="inline-flex min-w-0 items-center gap-1.5 rounded-[var(--radius-control)] border border-transparent px-2 py-1.5 text-[15px] font-semibold text-ink hover:border-rule hover:bg-sunk"
      >
        <FolderKanban className="h-4 w-4 shrink-0 text-graphite" aria-hidden="true" />
        <span className="max-w-[120px] truncate sm:max-w-[280px]">{active.name}</span>
        <ChevronDown className={cn("h-4 w-4 shrink-0 text-graphite transition-transform", open && "rotate-180")} aria-hidden="true" />
      </button>
      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label="Projects"
          onKeyDown={onMenuKey}
          ref={(el) => {
            el?.querySelector<HTMLElement>("[role=menuitem]")?.focus();
          }}
          className="fade-in absolute top-full left-0 z-50 mt-1 w-[min(340px,calc(100vw-2rem))] overflow-hidden rounded-[var(--radius-panel)] border border-rule bg-surface py-1 shadow-overlay"
        >
          <p className="px-3 pt-2 pb-1 text-[14px] font-semibold text-graphite">
            {projects.length > recent.length ? `Recent: ${recent.length} of ${projects.length}` : "Projects"}
          </p>
          {recent.map((p) => (
            <button
              key={p.id}
              type="button"
              role="menuitem"
              onClick={() => {
                close(false);
                onSelect(p.id);
              }}
              className="flex w-full items-start gap-2 px-3 py-2 text-left hover:bg-sunk focus:bg-sunk focus:outline-none"
            >
              <span className="mt-0.5 w-4 shrink-0">
                {p.id === active.id && <Check className="h-4 w-4 text-action" aria-hidden="true" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-medium text-ink">{p.name}</span>
                <span className="block text-[14px] text-graphite">
                  {p.analysis ? projectStatusLabel(p.status) : "Not analyzed yet"}
                  {p.updatedAt ? ` · ${relativeTime(p.updatedAt)}` : ""}
                </span>
              </span>
            </button>
          ))}
          <div className="my-1 border-t border-rule" />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              close(false);
              onNew();
            }}
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-[15px] font-medium text-ink hover:bg-sunk focus:bg-sunk focus:outline-none"
          >
            <Plus className="h-4 w-4 text-graphite" aria-hidden="true" />
            New project
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              close(false);
              onShowAll();
            }}
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-[15px] font-medium text-ink hover:bg-sunk focus:bg-sunk focus:outline-none"
          >
            <LayoutGrid className="h-4 w-4 text-graphite" aria-hidden="true" />
            All projects ({projects.length})
          </button>
        </div>
      )}
    </div>
  );
}
