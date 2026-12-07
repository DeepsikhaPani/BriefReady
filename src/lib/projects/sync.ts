import type { WorkspaceProject } from "@/types/project";

/**
 * Account sync, the pure part. The browser keeps, per project, the server version it
 * last saw and a fingerprint of the content at that moment. Comparing the two against
 * the current state tells every case apart without trusting clocks:
 *
 *   changed here       local fingerprint differs, server version unchanged → push
 *   changed elsewhere  server version moved, local unchanged               → pull
 *   changed on both    both moved                                          → conflict (keep both)
 *   deleted here       known, missing locally                              → delete on the server
 *   deleted elsewhere  known, missing on the server                        → remove locally
 */

export interface SyncMetaEntry {
  version: number;
  fingerprint: string;
}

export interface SyncMeta {
  userId: string;
  projects: Record<string, SyncMetaEntry>;
  /** Projects the person chose to keep in this browser only. */
  localOnly: string[];
  /** Set on the first sign-in in this browser, until they decide about moving local projects. */
  pendingImport?: boolean;
}

export interface RemoteSummary {
  id: string;
  name: string;
  version: number;
  updatedAt: string;
}

export type SyncAction =
  | { type: "pull"; id: string }
  | { type: "push"; id: string; baseVersion: number }
  | { type: "conflict"; id: string }
  | { type: "adopt"; id: string; version: number }
  | { type: "deleteRemote"; id: string; version: number }
  | { type: "deleteLocal"; id: string }
  | { type: "forget"; id: string };

/** Fields that change without the person editing anything: they don't make a project "changed". */
function stableJson(project: WorkspaceProject): string {
  return JSON.stringify(project, (key, value) => {
    if (key === "lastAccessedAt" || key === "syncedAt") return undefined;
    return value;
  });
}

/** A fast 64-bit content hash (two 32-bit FNV-1a passes). Not for security. */
export function fingerprint(project: WorkspaceProject): string {
  const text = stableJson(project);
  let a = 0x811c9dc5;
  let b = 0x01000193 ^ text.length;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193);
    b = Math.imul(b ^ c, 0x5bd1e995);
  }
  return `${(a >>> 0).toString(36)}-${(b >>> 0).toString(36)}-${text.length.toString(36)}`;
}

/** An untouched "Untitled Project" isn't worth putting in the account. */
export function isBlankProject(project: WorkspaceProject): boolean {
  return !project.analysis && !project.requestText.trim() && project.changeHistory.length <= 1;
}

export function emptyMeta(userId: string): SyncMeta {
  return { userId, projects: {}, localOnly: [] };
}

/** Projects in this browser that the account doesn't have yet. Offered for import on first sign-in. */
export function importCandidates(local: WorkspaceProject[], remote: RemoteSummary[]): WorkspaceProject[] {
  const onServer = new Set(remote.map((r) => r.id));
  return local.filter((p) => !onServer.has(p.id) && !isBlankProject(p));
}

export function planSync(local: WorkspaceProject[], remote: RemoteSummary[], meta: SyncMeta): SyncAction[] {
  const actions: SyncAction[] = [];
  const localById = new Map(local.map((p) => [p.id, p]));
  const remoteById = new Map(remote.map((r) => [r.id, r]));
  const localOnly = new Set(meta.localOnly);
  const ids = new Set([...localById.keys(), ...remoteById.keys(), ...Object.keys(meta.projects)]);

  for (const id of ids) {
    const l = localById.get(id);
    const r = remoteById.get(id);
    const known = meta.projects[id];

    if (l && localOnly.has(id) && !r) continue;

    if (!known) {
      if (l && r) {
        // Both sides have it but this browser never synced it (signed out and back in, say).
        actions.push(l.updatedAt === r.updatedAt ? { type: "adopt", id, version: r.version } : { type: "conflict", id });
      } else if (r) {
        actions.push({ type: "pull", id });
      } else if (l && !isBlankProject(l)) {
        actions.push({ type: "push", id, baseVersion: 0 });
      }
      continue;
    }

    const dirty = l ? fingerprint(l) !== known.fingerprint : false;

    if (l && r) {
      const remoteMoved = r.version !== known.version;
      if (remoteMoved && dirty) actions.push({ type: "conflict", id });
      else if (remoteMoved) actions.push({ type: "pull", id });
      else if (dirty) actions.push({ type: "push", id, baseVersion: known.version });
    } else if (l && !r) {
      // Deleted in another browser. Keep it only if it was edited here since.
      actions.push(dirty ? { type: "push", id, baseVersion: 0 } : { type: "deleteLocal", id });
    } else if (!l && r) {
      // Deleted here. If another browser edited it meanwhile, bring it back rather than lose that work.
      actions.push(r.version === known.version ? { type: "deleteRemote", id, version: r.version } : { type: "pull", id });
    } else {
      actions.push({ type: "forget", id });
    }
  }
  return actions;
}

/** The copy kept when both sides changed: the server's version wins the original id. */
export function conflictCopy(local: WorkspaceProject, newId: string, now: string): WorkspaceProject {
  const copy: WorkspaceProject = {
    ...local,
    id: newId,
    name: `${local.name} (edited on this device)`,
    updatedAt: now,
    changeHistory: [
      {
        id: `${newId}-conflict`,
        timestamp: now,
        entityType: "project",
        entityId: newId,
        entityLabel: local.name,
        action: "added",
        updatedValue: "Saved as a copy: this project was also changed on another device",
        source: "user",
        actor: "Project Owner",
      },
      ...local.changeHistory,
    ],
  };
  // The review link belongs to the original; two projects checking one link would double every alert.
  delete copy.shareToken;
  delete copy.shareOwnerKey;
  delete copy.clientReview;
  // Its review status came from that link, so the copy starts again as a draft.
  copy.status = "draft";
  return copy;
}

const META_KEY = "briefready_sync_meta_v1";

export function loadSyncMeta(): SyncMeta | null {
  try {
    const raw = window.localStorage.getItem(META_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SyncMeta;
    return parsed && typeof parsed.userId === "string" && parsed.projects ? { ...parsed, localOnly: Array.isArray(parsed.localOnly) ? parsed.localOnly : [] } : null;
  } catch {
    return null;
  }
}

export function saveSyncMeta(meta: SyncMeta | null): void {
  try {
    if (meta) window.localStorage.setItem(META_KEY, JSON.stringify(meta));
    else window.localStorage.removeItem(META_KEY);
  } catch {
    // Storage full or blocked: the next sync works it out again from the server.
  }
}
