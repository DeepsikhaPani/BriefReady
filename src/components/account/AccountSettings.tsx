"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Loader2 } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { authClient, authErrorMessage } from "@/lib/auth/client";
import { refreshAccount, useAccount } from "@/lib/account/useAccount";
import { clearProjectsFromStorage } from "@/lib/projects/store";
import { saveSyncMeta } from "@/lib/projects/sync";
import { TextInput } from "./AccountShell";
import { SignOutDialog } from "./SignOutDialog";

type Note = { type: "ok" | "error"; text: string } | null;

function Section({ title, children, id }: { title: string; children: React.ReactNode; id: string }) {
  return (
    <section aria-labelledby={id} className="border-t border-rule py-8 first:border-t-0 first:pt-0">
      <h2 id={id} className="text-[19px] font-semibold text-ink">
        {title}
      </h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Feedback({ note }: { note: Note }) {
  if (!note) return null;
  return (
    <p
      role={note.type === "error" ? "alert" : "status"}
      className={`text-[14px] font-medium ${note.type === "error" ? "text-missing" : "text-confirmed"}`}
    >
      {note.text}
    </p>
  );
}

export function AccountSettings() {
  const router = useRouter();
  const account = useAccount();
  const [projectCount, setProjectCount] = useState<number | null>(null);

  const [name, setName] = useState<string | null>(null);
  const [nameNote, setNameNote] = useState<Note>(null);
  const [savingName, setSavingName] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passwordNote, setPasswordNote] = useState<Note>(null);
  const [savingPassword, setSavingPassword] = useState(false);

  const [confirmEmail, setConfirmEmail] = useState("");
  const [deletePassword, setDeletePassword] = useState("");
  const [clearBrowser, setClearBrowser] = useState(false);
  const [deleteNote, setDeleteNote] = useState<Note>(null);
  const [deleting, setDeleting] = useState(false);
  // Someone who only ever used Google has no password; null while it's being checked.
  const [hasPassword, setHasPassword] = useState<boolean | null>(null);
  const [needsReauth, setNeedsReauth] = useState(false);
  const [reauthing, setReauthing] = useState(false);

  const [signingOut, setSigningOut] = useState(false);

  const signedIn = account.status === "signed_in";
  useEffect(() => {
    if (!signedIn) return;
    let cancelled = false;
    fetch("/api/projects", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((body: { projects: unknown[] } | null) => {
        if (!cancelled && body) setProjectCount(body.projects.length);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [signedIn]);

  useEffect(() => {
    if (!signedIn) return;
    let cancelled = false;
    authClient
      .listAccounts()
      .then(({ data }) => {
        if (cancelled) return;
        // If the list can't be read, fall back to asking for a password, as before.
        setHasPassword(data ? data.some((a) => a.providerId === "credential") : true);
      })
      .catch(() => {
        if (!cancelled) setHasPassword(true);
      });
    return () => {
      cancelled = true;
    };
  }, [signedIn]);

  useEffect(() => {
    if (account.status === "guest") router.replace("/signin?next=/account");
  }, [account.status, router]);

  if (account.status === "loading" || account.status === "guest") {
    return (
      <p role="status" className="flex items-center gap-2 text-[15px] text-graphite">
        <Loader2 className="h-4 w-4 animate-spin text-action" aria-hidden="true" />
        Loading your account
      </p>
    );
  }

  if (account.status === "disabled") {
    return (
      <div>
        <h1 className="text-[26px] font-semibold text-ink">Accounts aren&apos;t set up here</h1>
        <p className="mt-2 text-[15px] text-graphite">Your projects are saved in this browser.</p>
        <ButtonLink href="/workspace" className="mt-6">
          Open the workspace
        </ButtonLink>
      </div>
    );
  }

  const { user } = account;
  const shownName = name ?? user.name;
  const since = new Date(user.createdAt).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });

  const saveName = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = shownName.trim();
    if (!trimmed) {
      setNameNote({ type: "error", text: "Enter a name." });
      return;
    }
    setSavingName(true);
    setNameNote(null);
    const { error } = await authClient.updateUser({ name: trimmed });
    setSavingName(false);
    if (error) {
      setNameNote({ type: "error", text: authErrorMessage(error) });
      return;
    }
    await refreshAccount();
    setName(null);
    setNameNote({ type: "ok", text: "Name saved." });
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordNote(null);
    if (newPassword.length < 10) {
      setPasswordNote({ type: "error", text: "Use at least 10 characters for the new password." });
      return;
    }
    setSavingPassword(true);
    const { error } = await authClient.changePassword({
      currentPassword,
      newPassword,
      revokeOtherSessions: true,
    });
    setSavingPassword(false);
    if (error) {
      setPasswordNote({
        type: "error",
        text: error.code === "INVALID_PASSWORD" ? "Your current password is incorrect." : authErrorMessage(error),
      });
      return;
    }
    setCurrentPassword("");
    setNewPassword("");
    setPasswordNote({ type: "ok", text: "Password changed. Other devices have been signed out." });
  };

  const deleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeleteNote(null);
    if (confirmEmail.trim().toLowerCase() !== user.email.toLowerCase()) {
      setDeleteNote({ type: "error", text: "Type your email exactly as shown to confirm." });
      return;
    }
    setDeleting(true);
    setNeedsReauth(false);
    // Without a password, Better Auth accepts the request only from a sign-in made in the last 24 hours.
    const { error } = await authClient.deleteUser(hasPassword ? { password: deletePassword } : {});
    if (error) {
      setDeleting(false);
      if (error.code === "SESSION_EXPIRED") {
        setNeedsReauth(true);
        return;
      }
      setDeleteNote({
        type: "error",
        text: error.code === "INVALID_PASSWORD" ? "Your password is incorrect." : authErrorMessage(error),
      });
      return;
    }
    saveSyncMeta(null);
    if (clearBrowser) clearProjectsFromStorage();
    await refreshAccount();
    router.replace("/");
  };

  const reauthWithGoogle = async () => {
    setReauthing(true);
    const result = await authClient.signIn.social({ provider: "google", callbackURL: "/account#delete" });
    if (result?.error) {
      setReauthing(false);
      setDeleteNote({ type: "error", text: authErrorMessage(result.error) });
    }
  };

  return (
    <div>
      <h1 className="text-[26px] font-semibold tracking-[-0.01em] text-ink">Your account</h1>
      <p className="mt-1 text-[15px] text-graphite">
        {user.email}, member since {since}
      </p>

      <div className="mt-8 rounded-[var(--radius-panel)] border border-rule bg-surface p-5 sm:p-6">
        <Section id="profile" title="Profile">
          <form onSubmit={saveName} className="space-y-3">
            <TextInput
              id="account-name"
              label="Name"
              autoComplete="name"
              value={shownName}
              maxLength={120}
              onChange={(e) => setName(e.target.value)}
            />
            <TextInput id="account-email" label="Email" value={user.email} readOnly disabled hint="Changing your email isn't available yet." />
            <div className="flex items-center gap-3">
              <Button type="submit" variant="secondary" loading={savingName} disabled={shownName.trim() === user.name}>
                Save name
              </Button>
              <Feedback note={nameNote} />
            </div>
          </form>
        </Section>

        <Section id="password" title={hasPassword === false ? "Password" : "Change password"}>
          {hasPassword === false ? (
            <p className="text-[15px] leading-relaxed text-graphite">
              You sign in with Google, so there&apos;s no BriefReady password to change. Your Google account&apos;s
              security settings apply.
            </p>
          ) : (
            <form onSubmit={changePassword} className="space-y-3">
              <TextInput
                id="current-password"
                label="Current password"
                type="password"
                autoComplete="current-password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
              <TextInput
                id="new-password"
                label="New password"
                type="password"
                autoComplete="new-password"
                required
                minLength={10}
                maxLength={128}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                hint="At least 10 characters. Changing it signs out your other devices."
              />
              <div className="flex items-center gap-3">
                <Button type="submit" variant="secondary" loading={savingPassword}>
                  Change password
                </Button>
                <Feedback note={passwordNote} />
              </div>
            </form>
          )}
        </Section>

        <Section id="data" title="Your data">
          <p className="text-[15px] leading-relaxed text-graphite">
            {projectCount === null
              ? "Your projects are saved to your account."
              : `${projectCount} project${projectCount === 1 ? " is" : "s are"} saved to your account.`}{" "}
            The download has every project, with its analysis, answers and history, and your review links.
          </p>
          <a
            href="/api/account/export"
            download
            className="mt-3 inline-flex h-10 items-center gap-2 rounded-[var(--radius-control)] border border-rule-strong bg-surface px-4 text-[14px] font-semibold text-ink hover:bg-sunk"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Download your data
          </a>
        </Section>

        <Section id="session" title="Sign out">
          <p className="text-[15px] text-graphite">You&apos;ll choose whether to keep a copy of your projects in this browser.</p>
          <Button variant="secondary" className="mt-3" onClick={() => setSigningOut(true)}>
            Sign out
          </Button>
        </Section>

        <Section id="delete" title="Delete account">
          <p className="text-[15px] leading-relaxed text-graphite">
            This permanently deletes your account, every project saved to it and your review links. Clients with a link
            will no longer be able to open it. It can&apos;t be undone, so download your data first if you might need it.
          </p>
          <form onSubmit={deleteAccount} className="mt-4 space-y-3">
            <TextInput
              id="confirm-email"
              label={`Type ${user.email} to confirm`}
              autoComplete="off"
              value={confirmEmail}
              onChange={(e) => setConfirmEmail(e.target.value)}
            />
            {hasPassword && (
              <TextInput
                id="delete-password"
                label="Password"
                type="password"
                autoComplete="current-password"
                required
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
              />
            )}
            <label className="flex items-start gap-2 text-[14px] text-ink">
              <input
                type="checkbox"
                checked={clearBrowser}
                onChange={(e) => setClearBrowser(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[var(--action)]"
              />
              Also remove the projects saved in this browser
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <Button
                type="submit"
                variant="danger"
                loading={deleting}
                disabled={
                  hasPassword === null ||
                  confirmEmail.trim().toLowerCase() !== user.email.toLowerCase() ||
                  (hasPassword && !deletePassword)
                }
              >
                Delete my account
              </Button>
              <Feedback note={deleteNote} />
            </div>
            {needsReauth && (
              <div role="alert" className="space-y-3 rounded-[var(--radius-control)] border border-rule bg-sunk p-4">
                <p className="text-[14px] leading-relaxed text-ink">
                  To confirm it&apos;s you, sign in with Google again. You&apos;ll come back here, and can then delete
                  the account.
                </p>
                <Button type="button" variant="secondary" loading={reauthing} onClick={reauthWithGoogle}>
                  Sign in with Google again
                </Button>
              </div>
            )}
          </form>
        </Section>
      </div>

      <SignOutDialog
        open={signingOut}
        onClose={() => setSigningOut(false)}
        onSignedOut={() => router.replace("/")}
      />
    </div>
  );
}
