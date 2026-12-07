import { NextResponse } from "next/server";
import { GMAIL_SESSION_COOKIE } from "@/lib/email/gmail-session";

export async function POST() {
  const response = NextResponse.json({ disconnected: true });
  response.cookies.delete(GMAIL_SESSION_COOKIE);
  return response;
}
