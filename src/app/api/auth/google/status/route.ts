import { NextRequest, NextResponse } from "next/server";
import { decryptSecret } from "@/lib/security/crypto";

export async function GET(request: NextRequest) {
  const configured = Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() &&
      process.env.GOOGLE_CLIENT_SECRET?.trim()
  );
  const rawCookie = request.cookies.get("br_gmail_session")?.value;
  if (!rawCookie) {
    return NextResponse.json({ connected: false, configured });
  }

  const decrypted = decryptSecret(rawCookie);
  if (!decrypted) {
    return NextResponse.json({ connected: false, configured });
  }

  return NextResponse.json({ connected: true, configured });
}
