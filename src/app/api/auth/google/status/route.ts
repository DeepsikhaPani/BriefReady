import { connection, NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/server";
import { isGmailSendEnabled, isGoogleOAuthConfigured } from "@/lib/email/gmail-config";
import { GMAIL_SESSION_COOKIE, openGmailSession } from "@/lib/email/gmail-session";

export async function GET(request: NextRequest) {
  // Per request, so a build without GMAIL_SEND_ENABLED doesn't freeze the "Gmail off" answer.
  await connection();
  const enabled = isGmailSendEnabled();
  const configured = enabled && isGoogleOAuthConfigured();
  // Gmail is tied to a BriefReady account; signed out, it can't be connected or used.
  const user = configured ? await getSessionUser(request.headers) : null;
  const connected = Boolean(user && openGmailSession(request.cookies.get(GMAIL_SESSION_COOKIE)?.value, user.id));
  return NextResponse.json({ enabled, configured, signedIn: Boolean(user), connected });
}
