"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { AccountShell } from "@/components/account/AccountShell";
import { Button, ButtonLink } from "@/components/ui/Button";
import { authClient, authErrorMessage } from "@/lib/auth/client";

function ResetPasswordForm() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get("token");

  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!token) {
    return (
      <div>
        <h1 className="text-[26px] font-semibold tracking-[-0.01em] text-ink">Invalid reset link</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-graphite">
          This password reset link is missing a token or has expired.
        </p>
        <ButtonLink href="/forgot-password" className="mt-6">
          Request a new link
        </ButtonLink>
      </div>
    );
  }

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 10) {
      setError("Use at least 10 characters for the password.");
      return;
    }
    setBusy(true);
    const result = await authClient.resetPassword({
      newPassword: password,
      token,
    });
    setBusy(false);
    if (result.error) {
      setError(authErrorMessage(result.error));
      return;
    }
    router.replace("/signin");
  };

  return (
    <div>
      <h1 className="text-[26px] font-semibold tracking-[-0.01em] text-ink">Choose a new password</h1>
      <p className="mt-2 text-[15px] leading-relaxed text-graphite">
        Enter a new password for your BriefReady account.
      </p>

      <form onSubmit={onSubmit} className="mt-8 space-y-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="password" className="text-[14px] font-semibold text-ink">
            New password
          </label>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={10}
              maxLength={128}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-describedby="password-hint"
              className="w-full rounded-[var(--radius-control)] border border-rule-strong bg-surface py-2 pr-11 pl-3 text-[15px] text-ink transition-colors hover:border-graphite/60 focus:border-action focus:outline-none focus:ring-3 focus:ring-action-soft"
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              className="absolute top-1/2 right-1 -translate-y-1/2 rounded-[var(--radius-control)] p-2 text-graphite hover:bg-sunk hover:text-ink"
            >
              {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
            </button>
          </div>
          <p id="password-hint" className="text-[13px] text-graphite">
            At least 10 characters. A few unrelated words make a strong one.
          </p>
        </div>

        {error && (
          <p role="alert" className="rounded-[var(--radius-control)] border border-missing/40 bg-missing-fill/40 px-3 py-2 text-[14px] font-medium text-missing">
            {error}
          </p>
        )}

        <Button type="submit" loading={busy} className="w-full">
          {busy ? "Resetting password" : "Reset password"}
        </Button>
      </form>

      <p className="mt-6 text-[14px] text-graphite">
        <Link href="/signin" className="font-semibold text-action hover:underline">
          Back to sign in
        </Link>
      </p>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <AccountShell>
      <Suspense fallback={null}>
        <ResetPasswordForm />
      </Suspense>
    </AccountShell>
  );
}
