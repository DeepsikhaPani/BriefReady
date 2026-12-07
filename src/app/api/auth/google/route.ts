import crypto from "crypto";
import { NextResponse } from "next/server";
import { gmailRedirectUri, isGmailSendEnabled } from "@/lib/email/gmail-config";

export async function GET() {
  if (!isGmailSendEnabled()) {
    return NextResponse.json({ error: "Sending through Gmail is not available." }, { status: 503 });
  }
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const redirectUri = gmailRedirectUri();

  if (!clientId) {
    return NextResponse.json(
      {
        error:
          "Google OAuth is not configured on the server (missing GOOGLE_CLIENT_ID).",
      },
      { status: 503 }
    );
  }

  const state = crypto.randomBytes(16).toString("hex");
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    // Narrowest Gmail permission supporting send-only workflow
    scope: "https://www.googleapis.com/auth/gmail.send",
    access_type: "offline",
    prompt: "consent",
    state,
  });

  const response = NextResponse.redirect(
    `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`
  );

  response.cookies.set("br_oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 600,
    path: "/",
  });

  return response;
}
