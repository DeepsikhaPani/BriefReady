"use client";

import { useMemo, useState } from "react";
import {
  Plus,
  Search,
  Copy,
  Trash2,
  Edit3,
  FolderOpen,
  X,
  Check,
} from "lucide-react";
import { ProjectStatus, WorkspaceProject } from "@/types/project";
import { filterAndSortProjects } from "@/lib/projects/store";

interface ProjectDashboardModalProps {
  open: boolean;
  onClose: () => void;
  projects: WorkspaceProject[];
  activeProjectId: string;
  onSelectProject: (id: string) => void;
  onCreateProject: (name: string, description: string) => void;
  onRenameProject: (id: string, name: string) => void;
  onDuplicateProject: (id: string) => void;
  onDeleteProject: (id: string) => void;
}

export function ProjectDashboardModal({
  open,
  onClose,
  projects,
  activeProjectId,
  onSelectProject,
  onCreateProject,
  onRenameProject,
  onDuplicateProject,
  onDeleteProject,
}: ProjectDashboardModalProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<ProjectStatus | "all">("all");
  const [sortBy, setSortBy] = useState<
    "lastAccessedAt" | "updatedAt" | "createdAt" | "name"
  >("lastAccessedAt");

  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [showNewForm, setShowNewForm] = useState(false);

  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const visibleProjects = useMemo(
    () =>
      filterAndSortProjects(projects, {
        search,
        statusFilter,
        sortBy,
      }),
    [projects, search, statusFilter, sortBy]
  );

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Projects"
      onClick={onClose}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-rule-strong bg-surface shadow-overlay"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-rule px-6 py-4">
          <div>
            <h2 className="text-lg font-bold text-ink">
              Projects Workspace ({projects.length})
            </h2>
            <p className="text-xs text-graphite">
              Switch, search, duplicate, or manage your saved discovery projects.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowNewForm((p) => !p)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-action px-3 py-1.5 text-xs font-semibold text-action-ink hover:bg-action-hover"
            >
              <Plus className="h-3.5 w-3.5" />
              New project
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close project manager"
              className="rounded-lg p-1.5 text-graphite hover:bg-sunk"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {showNewForm && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newName.trim()) return;
              onCreateProject(newName.trim(), newDesc.trim());
              setNewName("");
              setNewDesc("");
              setShowNewForm(false);
              onClose();
            }}
            className="border-b border-rule bg-sunk px-6 py-4"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                required
                placeholder="Project name (e.g., Acme Portal Redesign)"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="rounded-lg border border-rule-strong bg-surface px-3 py-2 text-sm text-ink focus:border-action focus:outline-none"
              />
              <input
                type="text"
                placeholder="Short description (optional)"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                className="rounded-lg border border-rule-strong bg-surface px-3 py-2 text-sm text-ink focus:border-action focus:outline-none"
              />
            </div>
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewForm(false)}
                className="rounded-lg px-3 py-1.5 text-xs font-medium text-graphite hover:bg-rule-strong/60"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-action px-3 py-1.5 text-xs font-semibold text-action-ink hover:bg-action-hover"
              >
                Create project
              </button>
            </div>
          </form>
        )}

        <div className="flex flex-wrap items-center gap-2 border-b border-rule px-6 py-3">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-graphite" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search projects..."
              aria-label="Search projects"
              className="w-full rounded-lg border border-rule-strong py-1.5 pl-8 pr-3 text-xs text-ink focus:border-action focus:outline-none"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as ProjectStatus | "all")
            }
            aria-label="Filter by status"
            className="rounded-lg border border-rule-strong bg-surface px-2.5 py-1.5 text-xs text-ink"
          >
            <option value="all">All Statuses</option>
            <option value="draft">Draft</option>
            <option value="awaiting_review">Awaiting Review</option>
            <option value="approved">Approved</option>
            <option value="changes_requested">Changes Requested</option>
          </select>
          <select
            value={sortBy}
            onChange={(e) =>
              setSortBy(
                e.target.value as
                  | "lastAccessedAt"
                  | "updatedAt"
                  | "createdAt"
                  | "name"
              )
            }
            aria-label="Sort projects"
            className="rounded-lg border border-rule-strong bg-surface px-2.5 py-1.5 text-xs text-ink"
          >
            <option value="lastAccessedAt">Recently Accessed</option>
            <option value="updatedAt">Last Modified</option>
            <option value="createdAt">Created Date</option>
            <option value="name">Name (A–Z)</option>
          </select>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {visibleProjects.map((proj) => {
            const isActive = proj.id === activeProjectId;
            const reqCount = proj.analysis?.requirements.length ?? 0;
            return (
              <div
                key={proj.id}
                className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 transition ${
                  isActive
                    ? "border-action bg-sunk/60"
                    : "border-rule bg-surface hover:border-rule-strong"
                }`}
              >
                <div className="min-w-0 flex-1">
                  {renamingId === proj.id ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={renameValue}
                        onChange={(e) => setRenameValue(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            if (renameValue.trim()) onRenameProject(proj.id, renameValue.trim());
                            setRenamingId(null);
                          } else if (e.key === "Escape") {
                            e.stopPropagation();
                            setRenamingId(null);
                          }
                        }}
                        aria-label="Project name"
                        className="rounded-lg border border-action px-2.5 py-1 text-sm font-semibold text-ink focus:outline-none"
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (renameValue.trim()) {
                            onRenameProject(proj.id, renameValue.trim());
                          }
                          setRenamingId(null);
                        }}
                        aria-label="Save rename"
                        className="rounded-lg bg-confirmed p-1.5 text-action-ink"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectProject(proj.id);
                          onClose();
                        }}
                        className="truncate text-left text-sm font-bold text-ink hover:text-action"
                      >
                        {proj.name}
                      </button>
                      <span className="rounded-full bg-sunk px-2 py-0.5 text-[12px] font-semibold text-graphite">
                        {proj.status.replace("_", " ")}
                      </span>
                    </div>
                  )}
                  <p className="mt-0.5 truncate text-xs text-graphite">
                    {proj.description || "No description"}
                  </p>
                  <p className="mt-1 text-[12px] text-graphite">
                    {reqCount} requirements · Updated{" "}
                    {new Date(proj.updatedAt).toLocaleString()}
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  {!isActive && (
                    <button
                      type="button"
                      onClick={() => {
                        onSelectProject(proj.id);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-rule-strong px-2.5 py-1 text-xs font-medium text-ink hover:bg-sunk"
                    >
                      <FolderOpen className="h-3.5 w-3.5" />
                      Open
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setRenamingId(proj.id);
                      setRenameValue(proj.name);
                    }}
                    title="Rename project"
                    aria-label={`Rename ${proj.name}`}
                    className="rounded-lg p-1.5 text-graphite hover:bg-sunk"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDuplicateProject(proj.id)}
                    title="Duplicate project"
                    aria-label={`Duplicate ${proj.name}`}
                    className="rounded-lg p-1.5 text-graphite hover:bg-sunk"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  {projects.length > 1 &&
                    (confirmDeleteId === proj.id ? (
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteProject(proj.id);
                          setConfirmDeleteId(null);
                        }}
                        className="rounded-lg bg-missing px-2.5 py-1 text-xs font-semibold text-action-ink hover:bg-missing"
                      >
                        Confirm delete
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(proj.id)}
                        title="Delete project"
                        aria-label={`Delete ${proj.name}`}
                        className="rounded-lg p-1.5 text-missing hover:bg-missing-wash"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
