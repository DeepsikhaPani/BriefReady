import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Wordmark } from "@/components/landing/Wordmark";
import { ThemeSwitcher } from "@/components/theme/ThemeProvider";

/** The frame for the sign-in, sign-up and account pages. */
export function AccountShell({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <header className="flex items-center justify-between gap-3 border-b border-rule bg-surface px-4 py-2.5 sm:px-6">
        <Link href="/" aria-label="BriefReady home" className="rounded-[var(--radius-control)]">
          <Wordmark className="text-[19px]" />
        </Link>
        <div className="flex items-center gap-1">
          <Link
            href="/workspace"
            className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-control)] px-2.5 text-[14px] font-medium text-graphite hover:bg-sunk hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Workspace
          </Link>
          <ThemeSwitcher compact />
        </div>
      </header>
      <main id="main" className={`mx-auto w-full flex-1 px-4 py-10 sm:py-16 ${wide ? "max-w-2xl" : "max-w-md"}`}>
        {children}
      </main>
    </div>
  );
}

export function TextInput({
  label,
  hint,
  id,
  ...rest
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: React.ReactNode; id: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[14px] font-semibold text-ink">
        {label}
      </label>
      <input
        id={id}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className="w-full rounded-[var(--radius-control)] border border-rule-strong bg-surface px-3 py-2 text-[15px] text-ink placeholder:text-graphite/80 transition-colors hover:border-graphite/60 focus:border-action focus:outline-none focus:ring-3 focus:ring-action-soft disabled:opacity-60"
        {...rest}
      />
      {hint && (
        <p id={`${id}-hint`} className="text-[13px] text-graphite">
          {hint}
        </p>
      )}
    </div>
  );
}

/** Only same-site paths are allowed as a return address after signing in. */
export function safeNext(value: string | null | undefined, fallback = "/workspace"): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  return value;
}
