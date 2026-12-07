import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { decryptSecret, encryptSecret } from "@/lib/security/crypto";
import { validateEmailList } from "@/lib/email/generator";
import { buildMimeMessage, stripHeaderBreaks } from "@/lib/email/headers";
import { guardJsonRequest } from "@/lib/security/guard";
import { isGmailSendEnabled } from "@/lib/email/gmail-config";

const SendEmailSchema = z.object({
  recipient: z.string().trim().min(3).max(2000),
  cc: z.string().trim().max(2000).optional().default(""),
  bcc: z.string().trim().max(2000).optional().default(""),
  // Line breaks in a subject would start new mail headers, so they're flattened.
  subject: z.string().transform(stripHeaderBreaks).pipe(z.string().min(1).max(300)),
  body: z.string().trim().min(1).max(20000),
  confirmedByUser: z.literal(true, {
    error: "Explicit user confirmation is required before sending an email.",
  }),
  idempotencyKey: z.string().min(8).max(128),
});

// Track recent idempotency keys in memory to prevent accidental duplicate sends
const recentSends = new Map<
  string,
  { gmailMessageId: string; sentAt: string }
>();

const MAX_REMEMBERED_SENDS = 500;

function rememberSend(key: string, value: { gmailMessageId: string; sentAt: string }) {
  recentSends.set(key, value);
  while (recentSends.size > MAX_REMEMBERED_SENDS) {
    const oldest = recentSends.keys().next().value;
    if (oldest === undefined) break;
    recentSends.delete(oldest);
  }
}

export async function POST(request: NextRequest) {
  if (!isGmailSendEnabled()) {
    return NextResponse.json({ error: "Sending through Gmail is not available." }, { status: 503 });
  }
  const guard = await guardJsonRequest(request, { scope: "email", maxBytes: 64 * 1024 });
  if (!guard.ok) return guard.response;
  try {
    return await sendEmail(request, guard.body);
  } finally {
    await guard.release();
  }
}

async function sendEmail(request: NextRequest, rawBody: unknown) {
  const parsed = SendEmailSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid email request." },
      { status: 400 }
    );
  }

  const { recipient, cc, bcc, subject, body, idempotencyKey } = parsed.data;

  // Validate all email addresses
  const toCheck = validateEmailList(recipient);
  if (!toCheck.valid || toCheck.emails.length === 0) {
    return NextResponse.json(
      {
        error: toCheck.invalidEmail
          ? `Invalid recipient email address: ${stripHeaderBreaks(toCheck.invalidEmail ?? "")}`
          : "At least one valid recipient email is required.",
      },
      { status: 400 }
    );
  }

  const ccCheck = validateEmailList(cc);
  if (!ccCheck.valid) {
    return NextResponse.json(
      { error: `Invalid CC email address: ${stripHeaderBreaks(ccCheck.invalidEmail ?? "")}` },
      { status: 400 }
    );
  }

  const bccCheck = validateEmailList(bcc);
  if (!bccCheck.valid) {
    return NextResponse.json(
      { error: `Invalid BCC email address: ${stripHeaderBreaks(bccCheck.invalidEmail ?? "")}` },
      { status: 400 }
    );
  }

  // Prevent accidental duplicate sends
  const existing = recentSends.get(idempotencyKey);
  if (existing) {
    return NextResponse.json(
      {
        duplicatePrevented: true,
        gmailMessageId: existing.gmailMessageId,
        sentAt: existing.sentAt,
        status: "sent",
      },
      { status: 200 }
    );
  }

  const encryptedCookie = request.cookies.get("br_gmail_session")?.value;
  if (!encryptedCookie) {
    return NextResponse.json(
      {
        error:
          "Gmail is not connected. Please connect your Gmail account before sending.",
      },
      { status: 401 }
    );
  }

  const decrypted = decryptSecret(encryptedCookie);
  if (!decrypted) {
    return NextResponse.json(
      { error: "Gmail session is invalid or expired. Please reconnect Gmail." },
      { status: 401 }
    );
  }

  let session: {
    accessToken: string;
    refreshToken: string | null;
    expiresAt: number;
  };
  try {
    session = JSON.parse(decrypted);
  } catch {
    return NextResponse.json(
      { error: "Corrupted Gmail session. Please reconnect Gmail." },
      { status: 401 }
    );
  }

  let updatedCookieValue: string | null = null;

  // Refresh expired access token if refresh token is available
  if (Date.now() >= session.expiresAt - 60_000 && session.refreshToken) {
    const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
    if (clientId && clientSecret) {
      const refreshRes = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          refresh_token: session.refreshToken,
          grant_type: "refresh_token",
        }),
      });
      if (!refreshRes.ok) {
        return NextResponse.json(
          {
            error:
              "Gmail authorization expired or was revoked. Please reconnect Gmail.",
          },
          { status: 401 }
        );
      }
      const refreshed = await refreshRes.json();
      session = {
        accessToken: refreshed.access_token,
        refreshToken: session.refreshToken,
        expiresAt: Date.now() + (Number(refreshed.expires_in) || 3600) * 1000,
      };
      updatedCookieValue = encryptSecret(JSON.stringify(session));
    }
  }

  const rawMime = buildMimeMessage({
    to: toCheck.emails.join(", "),
    cc: ccCheck.emails.join(", "),
    bcc: bccCheck.emails.join(", "),
    subject,
    body,
  });

  const gmailRes = await fetch(
    "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${session.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ raw: rawMime }),
    }
  );

  if (gmailRes.status === 401 || gmailRes.status === 403) {
    return NextResponse.json(
      {
        error:
          "Gmail permission was revoked or expired. Please reconnect your Gmail account.",
      },
      { status: 401 }
    );
  }

  if (gmailRes.status === 429) {
    return NextResponse.json(
      {
        error: "Gmail API rate limit reached. Please try again in a moment.",
      },
      { status: 429 }
    );
  }

  if (!gmailRes.ok) {
    return NextResponse.json(
      { error: "Failed to send email through Gmail API." },
      { status: 502 }
    );
  }

  const gmailData = await gmailRes.json();
  const gmailMessageId = String(gmailData.id ?? "");
  const sentAt = new Date().toISOString();

  rememberSend(idempotencyKey, { gmailMessageId, sentAt });

  const response = NextResponse.json({
    gmailMessageId,
    sentAt,
    status: "sent",
  });

  if (updatedCookieValue) {
    response.cookies.set("br_gmail_session", updatedCookieValue, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 7,
      path: "/",
    });
  }

  return response;
}
