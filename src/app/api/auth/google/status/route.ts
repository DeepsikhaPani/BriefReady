import { NextRequest, NextResponse } from "next/server";
import { decryptSecret } from "@/lib/security/crypto";
import { isGmailSendEnabled, isGoogleOAuthConfigured } from "@/lib/email/gmail-config";

export async function GET(request: NextRequest) {
  const enabled = isGmailSendEnabled();
  const configured = enabled && isGoogleOAuthConfigured();
  const rawCookie = request.cookies.get("br_gmail_session")?.value;
  const connected = Boolean(configured && rawCookie && decryptSecret(rawCookie));
  return NextResponse.json({ enabled, configured, connected });
}
