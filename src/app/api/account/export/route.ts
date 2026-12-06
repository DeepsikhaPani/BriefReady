import { NextRequest, NextResponse } from "next/server";
import { requireUser, withDatabase } from "@/lib/auth/request";
import { exportUserData } from "@/lib/db/projects";

/** Everything stored for the signed-in user, as a JSON download. */
export async function GET(request: NextRequest) {
  return withDatabase(async () => {
    const guard = await requireUser(request);
    if (guard.error) return guard.error;
    const { user } = guard;
  
    const data = await exportUserData(user.id);
    const body = JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        account: { name: user.name, email: user.email, createdAt: user.createdAt },
        ...data,
      },
      null,
      2
    );
    const date = new Date().toISOString().slice(0, 10);
    return new NextResponse(body, {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="briefready-export-${date}.json"`,
        "Cache-Control": "no-store",
      },
    });
  });
}
