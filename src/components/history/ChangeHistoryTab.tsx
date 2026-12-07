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
      <section className="rounded-2xl border border-rule bg-surface p-4 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-base font-bold text-ink">
              <GitCompare className="h-4 w-4 shrink-0 text-action" />
              Version Snapshots &amp; Comparison ({project.versions.length})
            </h2>
            <p className="text-[13px] text-graphite">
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
            className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row"
          >
            <input
              type="text"
              value={snapshotLabel}
              onChange={(e) => setSnapshotLabel(e.target.value)}
              placeholder="Snapshot label (e.g., Post-Client Call)"
              className="min-w-0 flex-1 rounded-lg border border-rule-strong px-3 py-1.5 text-[13px] sm:w-56"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-lg bg-action px-3 py-1.5 text-[13px] font-semibold text-action-ink hover:bg-action-hover"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              Save snapshot
            </button>
          </form>
        </div>

        {project.versions.length === 1 && (
          // Each analysis saves a snapshot automatically; say so, so the count isn't a mystery.
          <p className="mt-4 text-[13px] text-graphite">
            Saved so far: &ldquo;{project.versions[0].label}&rdquo; ({new Date(project.versions[0].createdAt).toLocaleString()}),
            created automatically when the request was analyzed. Save another snapshot to compare changes.
          </p>
        )}

        {project.versions.length >= 2 && (
          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-[13px]">
              <span className="font-semibold text-graphite">Compare:</span>
              <select
                value={olderId}
                onChange={(e) => setOlderId(e.target.value)}
                aria-label="Older version"
                className="rounded-lg border border-rule-strong bg-surface px-2.5 py-1.5"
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
                className="rounded-lg border border-rule-strong bg-surface px-2.5 py-1.5"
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
                <div className="rounded-xl bg-confirmed-wash p-3 text-[13px] text-confirmed">
                  <div className="font-bold">+{diff.added.length} Added</div>
                  <ul className="mt-1 list-disc pl-4">
                    {diff.added.map((r) => (
                      <li key={r.id}>{r.title}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl bg-unclear-wash p-3 text-[13px] text-unclear">
                  <div className="font-bold">
                    {diff.modified.length} Modified
                  </div>
                  <ul className="mt-1 list-disc pl-4">
                    {diff.modified.map((r) => (
                      <li key={r.id}>{r.title}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl bg-missing-wash p-3 text-[13px] text-missing">
                  <div className="font-bold">-{diff.removed.length} Removed</div>
                  <ul className="mt-1 list-disc pl-4">
                    {diff.removed.map((r) => (
                      <li key={r.id}>{r.title}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl bg-action-soft p-3 text-[13px] text-action">
                  <div className="font-bold">Decisions Resolved</div>
                  <p className="mt-1">
                    {diff.resolvedDelta >= 0 ? `+${diff.resolvedDelta}` : diff.resolvedDelta}
                  </p>
                </div>
                <div className="rounded-xl bg-sunk p-3 text-[13px] text-ink">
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
      <section className="rounded-2xl border border-rule bg-surface p-6">
        <h2 className="flex items-center gap-2 text-base font-bold text-ink">
          <Network className="h-4 w-4 text-action" />
          Where each requirement came from
        </h2>
        <p className="mt-0.5 text-[13px] text-graphite">
          Original Statement → Requirement → Clarification → Checklist Task →
          User Story → Test Case
        </p>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead className="border-b border-rule text-[13px] text-graphite">
              <tr>
                <th className="py-2 pr-3">Requirement</th>
                <th className="py-2 pr-3">Evidence</th>
                <th className="py-2 pr-3">Checklist Tasks</th>
                <th className="py-2 pr-3">User Stories</th>
                <th className="py-2">Test Cases</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rule">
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
                    <td className="py-2.5 pr-3 font-semibold text-ink">
                      {req.id}: {req.title}
                    </td>
                    <td className="py-2.5 pr-3 italic text-graphite">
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
      <section className="rounded-2xl border border-rule bg-surface p-6">
        <h2 className="flex items-center gap-2 text-base font-bold text-ink">
          <History className="h-4 w-4 text-action" />
          Audit Change History ({project.changeHistory.length})
        </h2>
        <div className="mt-4 max-h-80 space-y-2 overflow-y-auto">
          {project.changeHistory.map((entry) => (
            <div
              key={entry.id}
              className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-rule p-3 text-[13px]"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded bg-sunk px-1.5 py-0.5 text-[13px] font-semibold text-graphite">
                    {entry.entityType} · {entry.action}
                  </span>
                  <span className="font-semibold text-ink">
                    {entry.entityLabel}
                  </span>
                </div>
                {entry.previousValue && (
                  <p className="mt-1 text-[13px] text-missing">
                    From: {entry.previousValue}
                  </p>
                )}
                {entry.updatedValue && (
                  <p className="mt-0.5 text-[13px] text-confirmed">
                    To: {entry.updatedValue}
                  </p>
                )}
              </div>
              <div className="text-right text-[13px] text-graphite">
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
