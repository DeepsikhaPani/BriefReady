"use client";

import { useSyncExternalStore } from "react";

export interface AccountUser {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export type AccountState =
  | { status: "loading" }
  /** The server has no database: accounts don't exist, so no sign-in controls are shown. */
  | { status: "disabled" }
  | { status: "guest" }
  | { status: "signed_in"; user: AccountUser };

let state: AccountState = { status: "loading" };
let inflight: Promise<void> | null = null;
const listeners = new Set<() => void>();

function set(next: AccountState) {
  state = next;
  listeners.forEach((l) => l());
}

/** Asks the server who is signed in. Shared by every component that uses the hook. */
export function refreshAccount(): Promise<void> {
  inflight ??= fetch("/api/account/me", { cache: "no-store", credentials: "same-origin" })
    .then(async (res) => {
      if (!res.ok) throw new Error(String(res.status));
      const body = (await res.json()) as { enabled: boolean; user: AccountUser | null };
      if (!body.enabled) set({ status: "disabled" });
      else if (body.user) set({ status: "signed_in", user: body.user });
      else set({ status: "guest" });
    })
    .catch(() => {
      // Offline or the server is down: behave like a guest until it answers. Projects stay local either way.
      if (state.status === "loading") set({ status: "disabled" });
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (state.status === "loading" && !inflight) void refreshAccount();
  return () => listeners.delete(listener);
}

const getSnapshot = () => state;
const serverState: AccountState = { status: "loading" };

export function useAccount(): AccountState {
  return useSyncExternalStore(subscribe, getSnapshot, () => serverState);
}
