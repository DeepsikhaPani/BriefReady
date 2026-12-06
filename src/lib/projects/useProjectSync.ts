"use client";

import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import type { WorkspaceProject } from "@/types/project";
import { createEmptyProject } from "./store";
import {
  conflictCopy,
  emptyMeta,
  fingerprint,
  importCandidates,
  loadSyncMeta,
  planSync,
  saveSyncMeta,
  type RemoteSummary,
  type SyncMeta,
} from "./sync";

export type SyncStatus = "off" | "syncing" | "synced" | "offline" | "error";

export interface ImportOffer {
  count: number;
}

interface Options {
  /** The signed-in user's id, or null for a guest. Sync runs only when set. */
  userId: string | null;
  hydrated: boolean;
  projects: WorkspaceProject[];
  setProjects: Dispatch<SetStateAction<WorkspaceProject[]>>;
  onNotice: (type: "success" | "error", message: string) => void;
}

class HttpError extends Error {
  constructor(readonly status: number) {
    super(`HTTP ${status}`);
  }
}

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    cache: "no-store",
    credentials: "same-origin",
    headers: init?.body ? { "Content-Type": "application/json" } : undefined,
  });
  if (!res.ok && res.status !== 409) throw new HttpError(res.status);
  return (await res.json()) as T;
}

type PutResponse = { version: number } | { error: "conflict"; server: { project: WorkspaceProject; version: number } | null };

/**
 * Keeps the browser's projects and the account's in step while signed in. The browser
 * copy stays the working copy; this pushes changes about 2 seconds after the last edit
 * and pulls changes from other devices on load, on focus and every minute.
 */
export function useProjectSync({ userId, hydrated, projects, setProjects, onNotice }: Options) {
  const [status, setStatus] = useState<SyncStatus>("off");
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [importOffer, setImportOffer] = useState<ImportOffer | null>(null);
  const [localOnly, setLocalOnly] = useState<string[]>([]);

  const projectsRef = useRef(projects);
  const metaRef = useRef<SyncMeta | null>(null);
  const runningRef = useRef<Promise<void> | null>(null);
  const againRef = useRef(false);
  const noticeRef = useRef(onNotice);

  useEffect(() => {
    projectsRef.current = projects;
  }, [projects]);
  useEffect(() => {
    noticeRef.current = onNotice;
  }, [onNotice]);

  const commitMeta = useCallback((meta: SyncMeta) => {
    metaRef.current = meta;
    saveSyncMeta(meta);
    setLocalOnly(meta.localOnly);
  }, []);

  /**
   * Applies a sync round's local changes against the list as it is at that moment, not
   * as it was when the round started. A project edited here while the round was talking
   * to the server is never overwritten: a pull or removal is skipped and its sync entry
   * put back, so the next round sees the edit and the server change and keeps both. A
   * conflict copy is made from the newest local version.
   */
  const applyLocal = useCallback(
    (round: {
      replace: Map<string, { project: WorkspaceProject; basis: string | null }>;
      remove: Map<string, string | null>;
      copies: Map<string, { newId: string; at: string }>;
      entries: SyncMeta["projects"];
      before: SyncMeta["projects"];
      meta: SyncMeta;
    }) => {
      const { replace, remove, copies, entries, before, meta } = round;
      const finish = (stale: Set<string>) => {
        const fixed = { ...entries };
        for (const id of stale) {
          if (before[id]) fixed[id] = before[id];
          else delete fixed[id];
        }
        // Written straight to the ref and storage: this may run inside a state updater.
        const next = { ...(metaRef.current ?? meta), projects: fixed };
        metaRef.current = next;
        saveSyncMeta(next);
      };
      if (replace.size === 0 && remove.size === 0) {
        finish(new Set());
        return;
      }
      setProjects((list) => {
        const stale = new Set<string>();
        const made: WorkspaceProject[] = [];
        const next: WorkspaceProject[] = [];
        for (const p of list) {
          if (remove.has(p.id)) {
            const basis = remove.get(p.id);
            if (basis && fingerprint(p) !== basis) {
              stale.add(p.id);
              next.push(p);
            }
            continue;
          }
          const r = replace.get(p.id);
          if (!r) {
            next.push(p);
            continue;
          }
          if (r.basis && fingerprint(p) !== r.basis) {
            stale.add(p.id);
            next.push(p);
            continue;
          }
          const copy = copies.get(p.id);
          if (copy) made.push(conflictCopy(p, copy.newId, copy.at));
          next.push(r.project);
        }
        const present = new Set(list.map((p) => p.id));
        for (const [id, r] of replace) if (!present.has(id)) next.push(r.project);
        finish(stale);
        if (stale.size > 0 || made.length > 0) againRef.current = true;
        const result = [...made, ...next];
        return result.length > 0 ? result : [createEmptyProject()];
      });
    },
    [setProjects]
  );

  const runOnce = useCallback(async () => {
    if (!userId) return;
    try {
      const { projects: remote } = await api<{ projects: RemoteSummary[] }>("/api/projects");

      let meta = metaRef.current ?? loadSyncMeta();
      if (!meta || meta.userId !== userId) {
        // First sign-in in this browser for this account: ask before moving local projects up.
        const candidates = importCandidates(projectsRef.current, remote).map((p) => p.id);
        meta = { ...emptyMeta(userId), localOnly: candidates, pendingImport: candidates.length > 0 };
      }
      if (meta.pendingImport && meta.localOnly.length > 0) setImportOffer({ count: meta.localOnly.length });
      commitMeta(meta);

      const actions = planSync(projectsRef.current, remote, meta);
      // Only show "Syncing" when there is something to move; a quiet check stays quiet.
      if (actions.some((a) => a.type !== "adopt" && a.type !== "forget")) setStatus("syncing");
      const replace = new Map<string, { project: WorkspaceProject; basis: string | null }>();
      const remove = new Map<string, string | null>();
      const copyOf = new Map<string, { newId: string; at: string }>();
      const before = meta.projects;
      const entries = { ...meta.projects };

      const localNow = (id: string) => projectsRef.current.find((p) => p.id === id);
      // The local version a pull or removal assumes: the last one synced, if this browser has it.
      const basisFor = (id: string) => (localNow(id) ? (before[id]?.fingerprint ?? null) : null);

      for (const action of actions) {
        switch (action.type) {
          case "pull": {
            const server = await api<{ project: WorkspaceProject; version: number }>(
              `/api/projects/${encodeURIComponent(action.id)}`
            );
            replace.set(action.id, { project: server.project, basis: basisFor(action.id) });
            entries[action.id] = { version: server.version, fingerprint: fingerprint(server.project) };
            break;
          }
          case "push": {
            const local = localNow(action.id);
            if (!local) break;
            const res = await api<PutResponse>(`/api/projects/${encodeURIComponent(action.id)}`, {
              method: "PUT",
              body: JSON.stringify({ baseVersion: action.baseVersion, project: local }),
            });
            if ("version" in res) {
              entries[action.id] = { version: res.version, fingerprint: fingerprint(local) };
              break;
            }
            if (!res.server) {
              // It was deleted on the server between list and write: recreate it next round.
              delete entries[action.id];
              againRef.current = true;
              break;
            }
            replace.set(action.id, { project: res.server.project, basis: null });
            entries[action.id] = { version: res.server.version, fingerprint: fingerprint(res.server.project) };
            copyOf.set(action.id, { newId: crypto.randomUUID(), at: new Date().toISOString() });
            break;
          }
          case "conflict": {
            const server = await api<{ project: WorkspaceProject; version: number }>(
              `/api/projects/${encodeURIComponent(action.id)}`
            );
            replace.set(action.id, { project: server.project, basis: null });
            entries[action.id] = { version: server.version, fingerprint: fingerprint(server.project) };
            if (localNow(action.id)) copyOf.set(action.id, { newId: crypto.randomUUID(), at: new Date().toISOString() });
            break;
          }
          case "adopt": {
            const local = localNow(action.id);
            if (local) entries[action.id] = { version: action.version, fingerprint: fingerprint(local) };
            break;
          }
          case "deleteRemote":
            await api(`/api/projects/${encodeURIComponent(action.id)}`, { method: "DELETE" });
            delete entries[action.id];
            break;
          case "deleteLocal":
            remove.set(action.id, basisFor(action.id));
            delete entries[action.id];
            break;
          case "forget":
            delete entries[action.id];
            break;
        }
      }

      applyLocal({ replace, remove, copies: copyOf, entries, before, meta });
      setStatus("synced");
      setLastSyncedAt(new Date().toISOString());

      const copies = copyOf.size;
      if (copies > 0) {
        noticeRef.current(
          "error",
          copies === 1
            ? "A project was changed here and on another device. Both versions are kept: yours is saved as a copy."
            : `${copies} projects were changed here and on another device. Both versions are kept: yours are saved as copies.`
        );
      }
    } catch (err) {
      if (err instanceof HttpError && err.status === 401) {
        setStatus("off");
        return;
      }
      setStatus(typeof navigator !== "undefined" && !navigator.onLine ? "offline" : err instanceof HttpError ? "error" : "offline");
    }
  }, [userId, applyLocal, commitMeta]);

  /** Runs a sync, or queues one more if a sync is already running. */
  const syncNow = useCallback(async () => {
    if (!userId) return;
    if (runningRef.current) {
      againRef.current = true;
      return runningRef.current;
    }
    const loop = async () => {
      do {
        againRef.current = false;
        await runOnce();
      } while (againRef.current);
    };
    runningRef.current = loop().finally(() => {
      runningRef.current = null;
    });
    return runningRef.current;
  }, [userId, runOnce]);

  // Start or stop with the session.
  useEffect(() => {
    if (!hydrated) return;
    if (!userId) {
      metaRef.current = null;
      queueMicrotask(() => {
        setStatus("off");
        setImportOffer(null);
      });
      return;
    }
    void syncNow();
  }, [hydrated, userId, syncNow]);

  // Push about 2 seconds after the last change.
  useEffect(() => {
    if (!hydrated || !userId) return;
    const timer = setTimeout(() => void syncNow(), 2000);
    return () => clearTimeout(timer);
  }, [projects, hydrated, userId, syncNow]);

  // Pick up changes from other devices.
  useEffect(() => {
    if (!hydrated || !userId) return;
    const run = () => void syncNow();
    const onVisible = () => {
      if (document.visibilityState === "visible") run();
    };
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") run();
    }, 60_000);
    window.addEventListener("focus", run);
    window.addEventListener("online", run);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", run);
      window.removeEventListener("online", run);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [hydrated, userId, syncNow]);

  /** Move the browser's projects into the account (first sign-in). */
  const acceptImport = useCallback(async () => {
    const meta = metaRef.current;
    if (!meta || !userId) return;
    const ids = new Set(meta.localOnly);
    const list = projectsRef.current.filter((p) => ids.has(p.id));
    try {
      const res = await api<{ imported: Record<string, number>; existing: string[] }>("/api/projects/import", {
        method: "POST",
        body: JSON.stringify({ projects: list }),
      });
      const entries = { ...meta.projects };
      for (const p of list) {
        if (res.imported[p.id]) entries[p.id] = { version: res.imported[p.id], fingerprint: fingerprint(p) };
      }
      commitMeta({ ...meta, projects: entries, localOnly: [], pendingImport: false });
      setImportOffer(null);
      const n = Object.keys(res.imported).length;
      noticeRef.current("success", `Moved ${n} project${n === 1 ? "" : "s"} to your account.`);
      void syncNow();
    } catch {
      noticeRef.current("error", "Couldn't move your projects. Check your connection and try again.");
    }
  }, [userId, commitMeta, syncNow]);

  /** Keep the browser's projects out of the account for now. */
  const declineImport = useCallback(() => {
    const meta = metaRef.current;
    if (meta) commitMeta({ ...meta, pendingImport: false });
    setImportOffer(null);
  }, [commitMeta]);

  /** Put one browser-only project into the account. */
  const moveToAccount = useCallback(
    (projectId: string) => {
      const meta = metaRef.current;
      if (!meta) return;
      commitMeta({ ...meta, localOnly: meta.localOnly.filter((id) => id !== projectId) });
      void syncNow();
    },
    [commitMeta, syncNow]
  );

  /** Remove a project from the account too (the caller removes it locally). */
  const forgetLocalOnly = useCallback(
    (projectId: string) => {
      const meta = metaRef.current;
      if (meta && meta.localOnly.includes(projectId)) {
        commitMeta({ ...meta, localOnly: meta.localOnly.filter((id) => id !== projectId) });
      }
    },
    [commitMeta]
  );

  /** Signing out: either keep the browser copy (and what was synced) or clear it. */
  const resetForSignOut = useCallback((removeLocal: boolean) => {
    metaRef.current = null;
    if (removeLocal) saveSyncMeta(null);
    setImportOffer(null);
    setStatus("off");
  }, []);

  return {
    status,
    lastSyncedAt,
    importOffer,
    localOnly,
    syncNow,
    acceptImport,
    declineImport,
    moveToAccount,
    forgetLocalOnly,
    resetForSignOut,
  };
}
