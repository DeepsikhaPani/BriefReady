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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Project Manager"
      onClick={onClose}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#c3c6d7] bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#e2e8f0] px-6 py-4 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-bold text-[#0d1c2e] dark:text-white">
              Projects Workspace ({projects.length})
            </h2>
            <p className="text-xs text-[#434655] dark:text-slate-400">
              Switch, search, duplicate, or manage your saved discovery projects.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowNewForm((p) => !p)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563eb] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1d4ed8]"
            >
              <Plus className="h-3.5 w-3.5" />
              New Project
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close project manager"
              className="rounded-lg p-1.5 text-[#434655] hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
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
            className="border-b border-[#e2e8f0] bg-[#f8f9ff] px-6 py-4 dark:border-slate-800 dark:bg-slate-800/50"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                required
                placeholder="Project name (e.g., Acme Portal Redesign)"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="rounded-lg border border-[#c3c6d7] bg-white px-3 py-2 text-sm text-[#0d1c2e] focus:border-[#2563eb] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
              <input
                type="text"
                placeholder="Short description (optional)"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                className="rounded-lg border border-[#c3c6d7] bg-white px-3 py-2 text-sm text-[#0d1c2e] focus:border-[#2563eb] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewForm(false)}
                className="rounded-lg px-3 py-1.5 text-xs font-medium text-[#434655] hover:bg-slate-200/60"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#2563eb] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1d4ed8]"
              >
                Create Workspace
              </button>
            </div>
          </form>
        )}

        <div className="flex flex-wrap items-center gap-2 border-b border-[#e2e8f0] px-6 py-3 dark:border-slate-800">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#64748b]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search projects..."
              aria-label="Search projects"
              className="w-full rounded-lg border border-[#c3c6d7] py-1.5 pl-8 pr-3 text-xs text-[#0d1c2e] focus:border-[#2563eb] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as ProjectStatus | "all")
            }
            aria-label="Filter by status"
            className="rounded-lg border border-[#c3c6d7] bg-white px-2.5 py-1.5 text-xs text-[#0d1c2e] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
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
            className="rounded-lg border border-[#c3c6d7] bg-white px-2.5 py-1.5 text-xs text-[#0d1c2e] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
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
                    ? "border-[#2563eb] bg-[#eff4ff]/60 dark:border-blue-500 dark:bg-blue-950/30"
                    : "border-[#e2e8f0] bg-white hover:border-[#c3c6d7] dark:border-slate-800 dark:bg-slate-900"
                }`}
              >
                <div className="min-w-0 flex-1">
                  {renamingId === proj.id ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={renameValue}
                        onChange={(e) => setRenameValue(e.target.value)}
                        className="rounded-lg border border-[#2563eb] px-2.5 py-1 text-sm font-semibold text-[#0d1c2e] focus:outline-none dark:bg-slate-800 dark:text-white"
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
                        className="rounded-lg bg-emerald-600 p-1.5 text-white"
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
                        className="truncate text-left text-sm font-bold text-[#0d1c2e] hover:text-[#2563eb] dark:text-white"
                      >
                        {proj.name}
                      </button>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {proj.status.replace("_", " ")}
                      </span>
                    </div>
                  )}
                  <p className="mt-0.5 truncate text-xs text-[#434655] dark:text-slate-400">
                    {proj.description || "No description"}
                  </p>
                  <p className="mt-1 text-[11px] text-[#64748b]">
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
                      className="inline-flex items-center gap-1 rounded-lg border border-[#c3c6d7] px-2.5 py-1 text-xs font-medium text-[#0d1c2e] hover:bg-[#eff4ff] dark:border-slate-700 dark:text-slate-200"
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
                    className="rounded-lg p-1.5 text-[#434655] hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDuplicateProject(proj.id)}
                    title="Duplicate project"
                    aria-label={`Duplicate ${proj.name}`}
                    className="rounded-lg p-1.5 text-[#434655] hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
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
                        className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-700"
                      >
                        Confirm Delete
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(proj.id)}
                        title="Delete project"
                        aria-label={`Delete ${proj.name}`}
                        className="rounded-lg p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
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
