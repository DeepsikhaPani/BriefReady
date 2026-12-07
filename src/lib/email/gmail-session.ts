import { decryptSecret, encryptSecret } from "@/lib/security/crypto";

/** Encrypted Gmail tokens, kept in an httpOnly cookie and tied to one BriefReady account. */
export const GMAIL_SESSION_COOKIE = "br_gmail_session";
/** OAuth state for the Gmail connect flow: `<random>.<userId>`. */
export const GMAIL_STATE_COOKIE = "br_oauth_state";

export interface GmailSession {
  userId: string;
  accessToken: string;
  refreshToken: string | null;
  expiresAt: number;
}

export function sealGmailSession(session: GmailSession): string {
  return encryptSecret(JSON.stringify(session));
}

/**
 * The Gmail tokens in the cookie, only when they belong to `userId`. A cookie from before
 * connections were tied to accounts, or from another account on the same browser, is ignored.
 */
export function openGmailSession(cookie: string | undefined, userId: string): GmailSession | null {
  if (!cookie) return null;
  const plain = decryptSecret(cookie);
  if (!plain) return null;
  try {
    const session = JSON.parse(plain) as Partial<GmailSession>;
    if (session.userId !== userId || typeof session.accessToken !== "string") return null;
    return {
      userId,
      accessToken: session.accessToken,
      refreshToken: typeof session.refreshToken === "string" ? session.refreshToken : null,
      expiresAt: Number(session.expiresAt) || 0,
    };
  } catch {
    return null;
  }
}

export function gmailStateValue(state: string, userId: string): string {
  return `${state}.${userId}`;
}

/** True when the state Google sent back matches the cookie and the same user is signed in. */
export function isValidGmailState(cookie: string | undefined, returned: string | null, userId: string): boolean {
  if (!cookie || !returned) return false;
  const dot = cookie.indexOf(".");
  if (dot <= 0) return false;
  return cookie.slice(0, dot) === returned && cookie.slice(dot + 1) === userId;
}
