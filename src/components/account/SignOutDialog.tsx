"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { authClient } from "@/lib/auth/client";
import { refreshAccount } from "@/lib/account/useAccount";
import { clearProjectsFromStorage } from "@/lib/projects/store";
import { saveSyncMeta } from "@/lib/projects/sync";

/**
 * Signing out asks one thing: keep a copy of the projects in this browser, or remove
 * them (the right choice on a shared computer). The account keeps its copy either way.
 */
export function SignOutDialog({
  open,
  onClose,
  onSignedOut,
}: {
  open: boolean;
  onClose: () => void;
  /** Called after signing out. `removed` says whether the browser copy was cleared. */
  onSignedOut: (removed: boolean) => void;
}) {
  const [busy, setBusy] = useState<"keep" | "remove" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const keepRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    keepRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, busy, onClose]);

  if (!open) return null;

  const signOut = async (remove: boolean) => {
    setBusy(remove ? "remove" : "keep");
    setError(null);
    const { error: err } = await authClient.signOut();
    if (err) {
      setBusy(null);
      setError("Couldn't sign out. Check your connection and try again.");
      return;
    }
    if (remove) {
      clearProjectsFromStorage();
      saveSyncMeta(null);
    }
    await refreshAccount();
    setBusy(null);
    onSignedOut(remove);
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/40 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="signout-title"
        aria-describedby="signout-desc"
        className="w-full max-w-md rounded-[var(--radius-panel)] border border-rule bg-surface p-5 shadow-overlay"
      >
        <h2 id="signout-title" className="text-[19px] font-semibold text-ink">
          Keep a copy in this browser?
        </h2>
        <p id="signout-desc" className="mt-2 text-[15px] leading-relaxed text-graphite">
          Your projects stay in your account either way. Remove the copy if other people use this computer.
        </p>
        {error && (
          <p role="alert" className="mt-3 text-[14px] font-medium text-missing">
            {error}
          </p>
        )}
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="quiet" onClick={onClose} disabled={busy !== null}>
            Cancel
          </Button>
          <Button variant="danger" onClick={() => void signOut(true)} loading={busy === "remove"} disabled={busy !== null}>
            Remove and sign out
          </Button>
          <Button ref={keepRef} onClick={() => void signOut(false)} loading={busy === "keep"} disabled={busy !== null}>
            Keep and sign out
          </Button>
        </div>
      </div>
    </div>
  );
}
