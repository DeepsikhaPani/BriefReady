import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, withDatabase } from "@/lib/auth/request";
import { importProjects } from "@/lib/db/projects";
import { MAX_IMPORT_BYTES, ProjectShape } from "@/lib/projects/remote-schema";
import type { WorkspaceProject } from "@/types/project";

const ImportSchema = z.object({ projects: z.array(ProjectShape).max(200) });

/** Moves projects from this browser into the account on first sign-in. */
export async function POST(request: NextRequest) {
  return withDatabase(async () => {
    const guard = await requireUser(request, { write: true });
    if (guard.error) return guard.error;
  
    if (Number(request.headers.get("content-length") ?? 0) > MAX_IMPORT_BYTES) {
      return NextResponse.json({ error: "This request is too large." }, { status: 413 });
    }
    const raw = await request.text();
    if (Buffer.byteLength(raw, "utf8") > MAX_IMPORT_BYTES) {
      return NextResponse.json({ error: "Too much to import at once." }, { status: 413 });
    }
    let body: unknown;
    try {
      body = JSON.parse(raw);
    } catch {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }
    const parsed = ImportSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "Invalid projects." }, { status: 400 });
  
    const result = await importProjects(guard.user.id, parsed.data.projects as unknown as WorkspaceProject[]);
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  });
}
