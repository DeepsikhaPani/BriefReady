import { NextResponse } from "next/server";
import { getAuth } from "@/lib/auth/server";

/** Better Auth's endpoints: sign up, sign in, sign out, session, password, delete account. */
async function handle(request: Request): Promise<Response> {
  const auth = getAuth();
  if (!auth) {
    return NextResponse.json({ error: "Accounts aren't enabled on this server." }, { status: 404 });
  }
  return auth.handler(request);
}

export const GET = handle;
export const POST = handle;
