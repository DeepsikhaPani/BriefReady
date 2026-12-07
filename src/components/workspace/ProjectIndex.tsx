"use client";

import { useMemo, useState } from "react";
import { ArrowRight, Copy, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import type { ProjectStatus, WorkspaceProject } from "@/types/project";
import { filterAndSortProjects } from "@/lib/projects/store";
import { countRequirements, getNextStep, projectStatusLabel, relativeTime } from "@/lib/workspace/stages";
import { EmptyState } from "./parts";

type Sort = "lastAccessedAt" | "updatedAt" | "createdAt" | "name";

const STATUS_FILTERS: Array<{ id: ProjectStatus | "all"; label: string }> = [
  { id: "all", label: "All" },
  { id: "draft", label: "Draft" },
  { id: "awaiting_review", label: "Waiting for client" },
  { id: "changes_requested", label: "Changes requested" },
  { id: "approved", label: "Client approved" },
];

const STATUS_TONE: Record<ProjectStatus, string> = {
  draft: "bg-sunk text-graphite",
  awaiting_review: "bg-action-soft text-action",
  changes_requested: "bg-unclear-wash text-unclear",
  approved: "bg-confirmed-wash text-confirmed",
};

/** Every project on one page: where each one stands and what it needs next. */
export function ProjectIndex({
  projects,
  activeId,
  onOpen,
  onNew,
  onRename,
  onDuplicate,
  onDelete,
}: {
  projects: WorkspaceProject[];
  activeId: string;
  onOpen: (id: string) => void;
  onNew: () => void;
  onRename: (id: string, name: string) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<ProjectStatus | "all">("all");
  const [sortBy, setSortBy] = useState<Sort>("lastAccessedAt");
  const [renaming, setRenaming] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");

  const visible = useMemo(
    () => filterAndSortProjects(projects, { search, statusFilter: status, sortBy }),
    [projects, search, status, sortBy]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-serif-display text-[28px] leading-tight text-ink sm:text-[32px]">Projects</h1>
          <p className="mt-1 text-[15px] text-graphite">
            {projects.length === 1 ? "1 project" : `${projects.length} projects`}. Open one to pick up where you left off.
          </p>
        </div>
        <Button onClick={onNew}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          New project
        </Button>
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <label className="relative block lg:w-72">
          <span className="sr-only">Search projects</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-graphite" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name"
            className="h-10 w-full rounded-[var(--radius-control)] border border-rule-strong bg-surface pr-3 pl-9 text-[15px] text-ink placeholder:text-graphite focus:border-action focus:ring-3 focus:ring-action-soft focus:outline-none"
          />
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Filter by status" className="flex flex-wrap gap-1.5">
            {STATUS_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={status === f.id}
                onClick={() => setStatus(f.id)}
                className={cn(
                  "rounded-full border px-3 py-1 text-[14px] font-medium transition-colors",
                  status === f.id ? "border-ink bg-ink text-paper" : "border-rule-strong text-ink hover:bg-sunk"
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 text-[14px] text-graphite">
            Sort
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as Sort)}
              className="h-9 rounded-[var(--radius-control)] border border-rule-strong bg-surface px-2 text-[14px] text-ink"
            >
              <option value="lastAccessedAt">Last opened</option>
              <option value="updatedAt">Last edited</option>
              <option value="createdAt">Newest</option>
              <option value="name">Name</option>
            </select>
          </label>
        </div>
      </div>

      {visible.length === 0 ? (
        <EmptyState title={projects.length === 0 ? "No projects yet" : "No projects match"}>
          {projects.length === 0
            ? "Start one by pasting a client's message."
            : "Try another search or status."}
        </EmptyState>
      ) : (
        <ul className="ws-stagger grid gap-3 md:grid-cols-2">
          {visible.map((p, i) => {
            const counts = countRequirements(p.analysis);
            const next = getNextStep(p);
            const isRenaming = renaming === p.id;
            return (
              <li
                key={p.id}
                style={{ "--i": i } as React.CSSProperties}
                className={cn(
                  "flex flex-col rounded-[var(--radius-panel)] border bg-surface p-4 sm:p-5",
                  p.id === activeId ? "border-ink/40" : "border-rule"
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  {isRenaming ? (
                    <form
                      className="flex flex-1 gap-2"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const name = renameValue.trim();
                        if (name) onRename(p.id, name.slice(0, 200));
                        setRenaming(null);
                      }}
                    >
                      <label className="sr-only" htmlFor={`rename-${p.id}`}>
                        Project name
                      </label>
                      <input
                        id={`rename-${p.id}`}
                        autoFocus
                        value={renameValue}
                        onChange={(e) => setRenameValue(e.target.value)}
                        onKeyDown={(e) => e.key === "Escape" && setRenaming(null)}
                        className="h-9 min-w-0 flex-1 rounded-[var(--radius-control)] border border-rule-strong bg-surface px-2.5 text-[15px] text-ink focus:border-action focus:ring-3 focus:ring-action-soft focus:outline-none"
                      />
                      <Button type="submit" size="sm">
                        Save
                      </Button>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onOpen(p.id)}
                      className="min-w-0 text-left text-[17px] leading-snug font-semibold text-ink hover:underline"
                    >
                      {p.name}
                    </button>
                  )}
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-2.5 py-0.5 text-[14px] font-semibold",
                      p.analysis ? STATUS_TONE[p.status] : "bg-sunk text-graphite"
                    )}
                  >
                    {p.analysis ? projectStatusLabel(p.status) : "Not analyzed"}
                  </span>
                </div>

                {p.analysis ? (
                  <p className="mt-2 text-[14px] text-graphite">
                    <span className="tabular-nums">{counts.confirmed}</span> confirmed ·{" "}
                    <span className="tabular-nums">{counts.unclear}</span> unclear ·{" "}
                    <span className="tabular-nums">{counts.missing}</span> missing
                  </p>
                ) : (
                  <p className="mt-2 line-clamp-2 text-[14px] text-graphite">
                    {p.requestText.trim() || "Empty: paste the client's message to start."}
                  </p>
                )}

                <p className="mt-3 text-[14px] text-ink">
                  <span className="text-graphite">Next: </span>
                  {next.title}
                </p>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-3">
                  <span className="text-[14px] text-graphite">Edited {relativeTime(p.updatedAt) || "never"}</span>
                  <div className="flex items-center gap-0.5">
                    <IconAction label={`Rename ${p.name}`} onClick={() => {
                      setRenaming(p.id);
                      setRenameValue(p.name);
                    }}>
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </IconAction>
                    <IconAction label={`Duplicate ${p.name}`} onClick={() => onDuplicate(p.id)}>
                      <Copy className="h-4 w-4" aria-hidden="true" />
                    </IconAction>
                    <IconAction label={`Delete ${p.name}`} danger onClick={() => onDelete(p.id)}>
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </IconAction>
                    <Button size="sm" variant="secondary" className="ml-1" onClick={() => onOpen(p.id)}>
                      Open
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function IconAction({
  label,
  onClick,
  danger,
  children,
}: {
  label: string;
  onClick: () => void;
  danger?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label.split(" ")[0]}
      className={cn(
        "inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-control)] text-graphite",
        danger ? "hover:bg-missing-wash hover:text-missing" : "hover:bg-sunk hover:text-ink"
      )}
    >
      {children}
    </button>
  );
}
