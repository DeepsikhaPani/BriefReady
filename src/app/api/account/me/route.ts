import { connection, NextRequest, NextResponse } from "next/server";
import { getSessionUser, isAuthEnabled } from "@/lib/auth/server";

/** Whether accounts exist on this server, and who is signed in. */
export async function GET(request: NextRequest) {
  // Per request, so a build without MONGODB_URI doesn't freeze the "accounts off" answer.
  await connection();
  if (!isAuthEnabled()) {
    return NextResponse.json({ enabled: false, user: null }, { headers: { "Cache-Control": "no-store" } });
  }
  const user = await getSessionUser(request.headers);
  return NextResponse.json({ enabled: true, user }, { headers: { "Cache-Control": "no-store" } });
}
