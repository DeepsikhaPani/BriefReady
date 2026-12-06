import { describe, expect, it } from "vitest";
import { createEmptyProject } from "@/lib/projects/store";
import {
  conflictCopy,
  emptyMeta,
  fingerprint,
  importCandidates,
  isBlankProject,
  planSync,
  type RemoteSummary,
  type SyncMeta,
} from "@/lib/projects/sync";
import type { WorkspaceProject } from "@/types/project";

// Outside a browser createEmptyProject uses a fixed id, so give each test project its own.
let seq = 0;
function blankProject(): WorkspaceProject {
  return { ...createEmptyProject(), id: `p-${++seq}` };
}
function project(name: string, text = "Build a bakery site"): WorkspaceProject {
  return { ...createEmptyProject(name), id: `p-${++seq}`, requestText: text };
}

function remoteOf(p: WorkspaceProject, version: number): RemoteSummary {
  return { id: p.id, name: p.name, version, updatedAt: p.updatedAt };
}

function metaWith(entries: Array<[WorkspaceProject, number]>, extra: Partial<SyncMeta> = {}): SyncMeta {
  return {
    ...emptyMeta("user-1"),
    projects: Object.fromEntries(entries.map(([p, v]) => [p.id, { version: v, fingerprint: fingerprint(p) }])),
    ...extra,
  };
}

describe("fingerprint", () => {
  it("ignores when a project was last opened or last checked for client responses", () => {
    const p = project("A");
    const opened = { ...p, lastAccessedAt: "2027-01-01T00:00:00.000Z" };
    const checked = { ...p, clientReview: { syncedAt: "x", decisions: {} } };
    const checkedLater = { ...p, clientReview: { syncedAt: "y", decisions: {} } };
    expect(fingerprint(opened)).toBe(fingerprint(p));
    expect(fingerprint(checked)).toBe(fingerprint(checkedLater));
  });

  it("changes when the content changes", () => {
    const p = project("A");
    expect(fingerprint({ ...p, requestText: "Something else" })).not.toBe(fingerprint(p));
    expect(fingerprint({ ...p, name: "B" })).not.toBe(fingerprint(p));
  });
});

describe("planSync", () => {
  it("does nothing when neither side changed", () => {
    const p = project("A");
    expect(planSync([p], [remoteOf(p, 3)], metaWith([[p, 3]]))).toEqual([]);
  });

  it("pushes a project edited here, naming the version it started from", () => {
    const p = project("A");
    const edited = { ...p, requestText: "Edited" };
    expect(planSync([edited], [remoteOf(p, 3)], metaWith([[p, 3]]))).toEqual([
      { type: "push", id: p.id, baseVersion: 3 },
    ]);
  });

  it("pulls a project edited on another device", () => {
    const p = project("A");
    expect(planSync([p], [remoteOf(p, 4)], metaWith([[p, 3]]))).toEqual([{ type: "pull", id: p.id }]);
  });

  it("flags a conflict when both sides changed", () => {
    const p = project("A");
    const edited = { ...p, requestText: "Edited" };
    expect(planSync([edited], [remoteOf(p, 4)], metaWith([[p, 3]]))).toEqual([{ type: "conflict", id: p.id }]);
  });

  it("deletes on the server what was deleted here", () => {
    const p = project("A");
    expect(planSync([], [remoteOf(p, 3)], metaWith([[p, 3]]))).toEqual([
      { type: "deleteRemote", id: p.id, version: 3 },
    ]);
  });

  it("brings back a project deleted here if another device edited it meanwhile", () => {
    const p = project("A");
    expect(planSync([], [remoteOf(p, 5)], metaWith([[p, 3]]))).toEqual([{ type: "pull", id: p.id }]);
  });

  it("removes locally what was deleted on another device, unless it was edited here", () => {
    const p = project("A");
    expect(planSync([p], [], metaWith([[p, 3]]))).toEqual([{ type: "deleteLocal", id: p.id }]);
    const edited = { ...p, requestText: "Edited" };
    expect(planSync([edited], [], metaWith([[p, 3]]))).toEqual([{ type: "push", id: p.id, baseVersion: 0 }]);
  });

  it("pulls new projects from the account and pushes new ones made here", () => {
    const mine = project("Made here");
    const theirs = project("Made elsewhere");
    const actions = planSync([mine], [remoteOf(theirs, 1)], metaWith([]));
    expect(actions).toContainEqual({ type: "pull", id: theirs.id });
    expect(actions).toContainEqual({ type: "push", id: mine.id, baseVersion: 0 });
  });

  it("never pushes an untouched blank project or one kept in this browser only", () => {
    const blank = blankProject();
    const kept = project("Private");
    expect(isBlankProject(blank)).toBe(true);
    expect(planSync([blank, kept], [], metaWith([], { localOnly: [kept.id] }))).toEqual([]);
  });

  it("adopts an unchanged copy both sides hold, and keeps both when they differ", () => {
    const p = project("A");
    expect(planSync([p], [remoteOf(p, 2)], metaWith([]))).toEqual([{ type: "adopt", id: p.id, version: 2 }]);
    const later = { ...p, updatedAt: "2027-02-01T00:00:00.000Z" };
    expect(planSync([later], [remoteOf(p, 2)], metaWith([]))).toEqual([{ type: "conflict", id: p.id }]);
  });

  it("forgets a project gone from both sides", () => {
    const p = project("A");
    expect(planSync([], [], metaWith([[p, 1]]))).toEqual([{ type: "forget", id: p.id }]);
  });
});

describe("import and conflict copies", () => {
  it("offers only real projects the account doesn't have", () => {
    const onServer = project("Synced");
    const local = project("Only here");
    const blank = blankProject();
    expect(importCandidates([onServer, local, blank], [remoteOf(onServer, 1)]).map((p) => p.name)).toEqual([
      "Only here",
    ]);
  });

  it("saves the local side of a conflict as a renamed copy without the review link", () => {
    const p: WorkspaceProject = { ...project("Bakery"), shareToken: "a".repeat(48), status: "changes_requested" };
    const copy = conflictCopy(p, "new-id", "2027-01-01T00:00:00.000Z");
    expect(copy.id).toBe("new-id");
    expect(copy.name).toBe("Bakery (edited on this device)");
    expect(copy.shareToken).toBeUndefined();
    expect(copy.status).toBe("draft");
    expect(copy.requestText).toBe(p.requestText);
  });
});
