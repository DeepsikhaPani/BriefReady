import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/server";
import { gmailRedirectUri, isGmailSendEnabled } from "@/lib/email/gmail-config";
import { GMAIL_STATE_COOKIE, gmailStateValue } from "@/lib/email/gmail-session";

export async function GET(request: NextRequest) {
  if (!isGmailSendEnabled()) {
    return NextResponse.json({ error: "Sending through Gmail is not available." }, { status: 503 });
  }
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  if (!clientId) {
    return NextResponse.json(
      { error: "Google OAuth is not configured on the server (missing GOOGLE_CLIENT_ID)." },
      { status: 503 }
    );
  }

  // Gmail is connected to a BriefReady account, so a signed-out visitor signs in first.
  const user = await getSessionUser(request.headers);
  if (!user) {
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL?.trim() || new URL(request.url).origin;
    return NextResponse.redirect(`${baseUrl}/signin?next=${encodeURIComponent("/workspace")}`);
  }

  const state = crypto.randomBytes(16).toString("hex");
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: gmailRedirectUri(),
    response_type: "code",
    // Narrowest Gmail permission supporting send-only workflow
    scope: "https://www.googleapis.com/auth/gmail.send",
    access_type: "offline",
    prompt: "consent",
    state,
  });

  const response = NextResponse.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
  response.cookies.set(GMAIL_STATE_COOKIE, gmailStateValue(state, user.id), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 600,
    path: "/",
  });
  return response;
}
