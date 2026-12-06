"use client";

import { useMemo, useState } from "react";
import { GitCompare, History, PlusCircle, Network } from "lucide-react";
import { ProjectVersionSnapshot, WorkspaceProject } from "@/types/project";

interface ChangeHistoryTabProps {
  project: WorkspaceProject;
  onCreateSnapshot: (label: string) => void;
}

function compareSnapshots(
  older: ProjectVersionSnapshot,
  newer: ProjectVersionSnapshot
) {
  const oldById = new Map(older.requirements.map((r) => [r.id, r]));
  const newById = new Map(newer.requirements.map((r) => [r.id, r]));

  const added = newer.requirements.filter((r) => !oldById.has(r.id));
  const removed = older.requirements.filter((r) => !newById.has(r.id));
  const modified = newer.requirements.filter((r) => {
    const prev = oldById.get(r.id);
    if (!prev) return false;
    return (
      prev.description !== r.description ||
      prev.status !== r.status ||
      prev.priority !== r.priority
    );
  });

  const resolvedDelta =
    newer.resolvedQuestionsCount - older.resolvedQuestionsCount;
  const conflictsDelta =
    newer.openContradictionsCount - older.openContradictionsCount;

  return { added, removed, modified, resolvedDelta, conflictsDelta };
}

export function ChangeHistoryTab({
  project,
  onCreateSnapshot,
}: ChangeHistoryTabProps) {
  const [snapshotLabel, setSnapshotLabel] = useState("");
  const [olderId, setOlderId] = useState<string>(
    project.versions[1]?.id ?? project.versions[0]?.id ?? ""
  );
  const [newerId, setNewerId] = useState<string>(
    project.versions[0]?.id ?? ""
  );

  const diff = useMemo(() => {
    const older = project.versions.find((v) => v.id === olderId);
    const newer = project.versions.find((v) => v.id === newerId);
    if (!older || !newer || older.id === newer.id) return null;
    return compareSnapshots(older, newer);
  }, [project.versions, olderId, newerId]);

  const requirements = project.analysis?.requirements ?? [];

  return (
    <div className="space-y-6">
      {/* Version Snapshots & Comparison */}
      <section className="rounded-2xl border border-[#e2e8f0] bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-[#0d1c2e] dark:text-white">
              <GitCompare className="h-4 w-4 text-[#2563eb]" />
              Version Snapshots &amp; Comparison ({project.versions.length})
            </h2>
            <p className="text-xs text-[#434655] dark:text-slate-400">
              Save immutable snapshots and compare added, modified, or removed
              requirements across versions.
            </p>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onCreateSnapshot(
                snapshotLabel.trim() || `v${project.versions.length + 1} Snapshot`
              );
              setSnapshotLabel("");
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={snapshotLabel}
              onChange={(e) => setSnapshotLabel(e.target.value)}
              placeholder="Snapshot label (e.g., Post-Client Call)"
              className="rounded-lg border border-[#c3c6d7] px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-lg bg-[#2563eb] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1d4ed8]"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              Save Snapshot
            </button>
          </form>
        </div>

        {project.versions.length >= 2 && (
          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-[#434655]">Compare:</span>
              <select
                value={olderId}
                onChange={(e) => setOlderId(e.target.value)}
                aria-label="Older version"
                className="rounded-lg border border-[#c3c6d7] bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {project.versions.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label} ({new Date(v.createdAt).toLocaleString()})
                  </option>
                ))}
              </select>
              <span>→</span>
              <select
                value={newerId}
                onChange={(e) => setNewerId(e.target.value)}
                aria-label="Newer version"
                className="rounded-lg border border-[#c3c6d7] bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {project.versions.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label} ({new Date(v.createdAt).toLocaleString()})
                  </option>
                ))}
              </select>
            </div>

            {diff && (
              <div className="grid gap-3 sm:grid-cols-5">
                <div className="rounded-xl bg-emerald-50 p-3 text-xs text-emerald-900">
                  <div className="font-bold">+{diff.added.length} Added</div>
                  <ul className="mt-1 list-disc pl-4">
                    {diff.added.map((r) => (
                      <li key={r.id}>{r.title}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl bg-amber-50 p-3 text-xs text-amber-900">
                  <div className="font-bold">
                    {diff.modified.length} Modified
                  </div>
                  <ul className="mt-1 list-disc pl-4">
                    {diff.modified.map((r) => (
                      <li key={r.id}>{r.title}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl bg-rose-50 p-3 text-xs text-rose-900">
                  <div className="font-bold">-{diff.removed.length} Removed</div>
                  <ul className="mt-1 list-disc pl-4">
                    {diff.removed.map((r) => (
                      <li key={r.id}>{r.title}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl bg-blue-50 p-3 text-xs text-blue-900">
                  <div className="font-bold">Decisions Resolved</div>
                  <p className="mt-1">
                    {diff.resolvedDelta >= 0 ? `+${diff.resolvedDelta}` : diff.resolvedDelta}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-100 p-3 text-xs text-slate-900">
                  <div className="font-bold">Open Conflicts Delta</div>
                  <p className="mt-1">
                    {diff.conflictsDelta >= 0 ? `+${diff.conflictsDelta}` : diff.conflictsDelta}
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* End-to-End Traceability Matrix */}
      <section className="rounded-2xl border border-[#e2e8f0] bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h2 className="flex items-center gap-2 text-base font-bold text-[#0d1c2e] dark:text-white">
          <Network className="h-4 w-4 text-indigo-600" />
          Requirement Traceability Matrix
        </h2>
        <p className="mt-0.5 text-xs text-[#434655] dark:text-slate-400">
          Original Statement → Requirement → Clarification → Checklist Task →
          User Story → Test Case
        </p>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#e2e8f0] text-[11px] uppercase text-[#64748b]">
              <tr>
                <th className="py-2 pr-3">Requirement</th>
                <th className="py-2 pr-3">Evidence</th>
                <th className="py-2 pr-3">Checklist Tasks</th>
                <th className="py-2 pr-3">User Stories</th>
                <th className="py-2">Test Cases</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e2e8f0]">
              {requirements.map((req) => {
                const linkedTasks = project.checklistTasks.filter(
                  (t) => t.relatedRequirementId === req.id
                );
                const linkedStories = project.userStories.filter(
                  (s) => s.relatedRequirementId === req.id
                );
                const linkedTests = project.testCases.filter(
                  (tc) => tc.relatedRequirementId === req.id
                );
                return (
                  <tr key={req.id}>
                    <td className="py-2.5 pr-3 font-semibold text-[#0d1c2e] dark:text-white">
                      {req.id}: {req.title}
                    </td>
                    <td className="py-2.5 pr-3 italic text-[#434655] dark:text-slate-400">
                      {req.evidence ? `"${req.evidence.slice(0, 60)}"` : "—"}
                    </td>
                    <td className="py-2.5 pr-3">{linkedTasks.length}</td>
                    <td className="py-2.5 pr-3">{linkedStories.length}</td>
                    <td className="py-2.5">{linkedTests.length}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Audit Log */}
      <section className="rounded-2xl border border-[#e2e8f0] bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h2 className="flex items-center gap-2 text-base font-bold text-[#0d1c2e] dark:text-white">
          <History className="h-4 w-4 text-[#2563eb]" />
          Audit Change History ({project.changeHistory.length})
        </h2>
        <div className="mt-4 max-h-80 space-y-2 overflow-y-auto">
          {project.changeHistory.map((entry) => (
            <div
              key={entry.id}
              className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-[#e2e8f0] p-3 text-xs dark:border-slate-800"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-700">
                    {entry.entityType} · {entry.action}
                  </span>
                  <span className="font-semibold text-[#0d1c2e] dark:text-white">
                    {entry.entityLabel}
                  </span>
                </div>
                {entry.previousValue && (
                  <p className="mt-1 text-[11px] text-rose-700">
                    From: {entry.previousValue}
                  </p>
                )}
                {entry.updatedValue && (
                  <p className="mt-0.5 text-[11px] text-emerald-700">
                    To: {entry.updatedValue}
                  </p>
                )}
              </div>
              <div className="text-right text-[11px] text-[#64748b]">
                <div>{entry.actor}</div>
                <div>{new Date(entry.timestamp).toLocaleString()}</div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
