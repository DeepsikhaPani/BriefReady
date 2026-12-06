import { NextRequest, NextResponse } from "next/server";
import { requireUser, withDatabase } from "@/lib/auth/request";
import { listProjects } from "@/lib/db/projects";

/** The signed-in user's projects: id, name, version and when each last changed. */
export async function GET(request: NextRequest) {
  return withDatabase(async () => {
    const guard = await requireUser(request);
    if (guard.error) return guard.error;
    const projects = await listProjects(guard.user.id);
    return NextResponse.json({ projects }, { headers: { "Cache-Control": "no-store" } });
  });
}
