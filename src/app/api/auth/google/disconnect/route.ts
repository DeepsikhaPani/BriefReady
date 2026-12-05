import { NextResponse } from "next/server";

export async function POST() {
  const response = NextResponse.json({ disconnected: true });
  response.cookies.delete("br_gmail_session");
  return response;
}
