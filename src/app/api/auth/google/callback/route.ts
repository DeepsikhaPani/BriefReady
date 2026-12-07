import { NextRequest, NextResponse } from "next/server";
import { encryptSecret } from "@/lib/security/crypto";
import { gmailRedirectUri, isGmailSendEnabled } from "@/lib/email/gmail-config";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const savedState = request.cookies.get("br_oauth_state")?.value;

  const baseUrl =
    process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000";

  if (!isGmailSendEnabled()) {
    return NextResponse.redirect(`${baseUrl}/workspace?gmail=not_configured`);
  }

  if (!code || !state || !savedState || state !== savedState) {
    return NextResponse.redirect(`${baseUrl}/workspace?gmail=error_state`);
  }

  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  const redirectUri = gmailRedirectUri();

  if (!clientId || !clientSecret) {
    return NextResponse.redirect(`${baseUrl}/workspace?gmail=not_configured`);
  }

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      return NextResponse.redirect(`${baseUrl}/workspace?gmail=token_exchange_failed`);
    }

    const tokenData = await tokenRes.json();
    const sessionPayload = JSON.stringify({
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token ?? null,
      expiresAt: Date.now() + (Number(tokenData.expires_in) || 3600) * 1000,
    });

    const encrypted = encryptSecret(sessionPayload);
    const response = NextResponse.redirect(`${baseUrl}/workspace?gmail=connected`);
    response.cookies.delete("br_oauth_state");
    response.cookies.set("br_gmail_session", encrypted, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 7,
      path: "/",
    });
    return response;
  } catch {
    return NextResponse.redirect(`${baseUrl}/workspace?gmail=error`);
  }
}
