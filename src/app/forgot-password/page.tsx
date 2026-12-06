"use client";

import { useState } from "react";
import Link from "next/link";
import { AccountShell, TextInput } from "@/components/account/AccountShell";
import { Button } from "@/components/ui/Button";
import { authClient, authErrorMessage } from "@/lib/auth/client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const result = await authClient.requestPasswordReset({
      email: email.trim(),
      redirectTo: "/reset-password",
    });
    setBusy(false);
    if (result.error) {
      setError(authErrorMessage(result.error));
      return;
    }
    setSent(true);
  };

  return (
    <AccountShell>
      {sent ? (
        <div>
          <h1 className="text-[26px] font-semibold tracking-[-0.01em] text-ink">Check your email</h1>
          <p className="mt-2 text-[15px] leading-relaxed text-graphite">
            If an account exists for <span className="font-semibold text-ink">{email.trim()}</span>, we&apos;ve sent a
            password reset link.
          </p>
          <p className="mt-4 text-[14px] text-graphite">
            <Link href="/signin" className="font-semibold text-action hover:underline">
              Back to sign in
            </Link>
          </p>
        </div>
      ) : (
        <div>
          <h1 className="text-[26px] font-semibold tracking-[-0.01em] text-ink">Reset your password</h1>
          <p className="mt-2 text-[15px] leading-relaxed text-graphite">
            Enter your email address and we&apos;ll send you a link to reset your password.
          </p>

          <form onSubmit={onSubmit} className="mt-8 space-y-4">
            <TextInput
              id="email"
              label="Email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              maxLength={254}
            />

            {error && (
              <p role="alert" className="rounded-[var(--radius-control)] border border-missing/40 bg-missing-fill/40 px-3 py-2 text-[14px] font-medium text-missing">
                {error}
              </p>
            )}

            <Button type="submit" loading={busy} className="w-full">
              {busy ? "Sending link" : "Send reset link"}
            </Button>
          </form>

          <p className="mt-6 text-[14px] text-graphite">
            Remembered your password?{" "}
            <Link href="/signin" className="font-semibold text-action hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      )}
    </AccountShell>
  );
}
