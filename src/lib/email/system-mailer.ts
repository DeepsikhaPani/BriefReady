import "server-only";
import { stripHeaderBreaks } from "./headers";

/**
 * Transactional mail (password reset, email verification) for the app itself. Uses Resend's
 * HTTP API when RESEND_API_KEY and EMAIL_FROM are set; no extra dependency needed.
 * Without them, links are printed to the server log in development only.
 */
export function isSystemMailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY?.trim() && process.env.EMAIL_FROM?.trim());
}

export interface SystemMail {
  to: string;
  subject: string;
  text: string;
}

export async function sendSystemMail(mail: SystemMail): Promise<boolean> {
  if (!isSystemMailConfigured()) return false;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY!.trim()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: stripHeaderBreaks(process.env.EMAIL_FROM!),
        to: [stripHeaderBreaks(mail.to)],
        subject: stripHeaderBreaks(mail.subject),
        text: mail.text,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      console.error(JSON.stringify({ event: "system_mail_failed", status: res.status }));
      return false;
    }
    return true;
  } catch {
    console.error(JSON.stringify({ event: "system_mail_failed", status: "network" }));
    return false;
  }
}

/** Sends the mail, or in development prints the link so the flow can be tested locally. Never logs links in production. */
export async function deliverAccountLink(kind: "reset" | "verify", to: string, url: string): Promise<void> {
  const subject = kind === "reset" ? "Reset your BriefReady password" : "Confirm your email for BriefReady";
  const text =
    kind === "reset"
      ? `Someone asked to reset the password for this BriefReady account.\n\nReset it here (the link expires in 1 hour):\n${url}\n\nIf this wasn't you, ignore this email; your password stays the same.`
      : `Welcome to BriefReady. Confirm your email address to finish creating your account:\n${url}\n\nIf you didn't sign up, ignore this email.`;
  if (await sendSystemMail({ to, subject, text })) return;
  if (process.env.NODE_ENV !== "production") {
    console.info(`[BriefReady] (dev only, no mail provider) ${kind === "reset" ? "Password reset" : "Verification"} link for ${to}: ${url}`);
    return;
  }
  console.warn(
    JSON.stringify({ event: kind === "reset" ? "password_reset_not_sent" : "verification_not_sent", reason: "no_mail_provider" })
  );
}

/** Email verification is on only when asked for and mail can actually be delivered. */
export function isEmailVerificationRequired(): boolean {
  return process.env.REQUIRE_EMAIL_VERIFICATION?.trim().toLowerCase() === "true" && isSystemMailConfigured();
}
