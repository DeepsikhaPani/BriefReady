import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, withDatabase } from "@/lib/auth/request";
import { deleteProject, getProject, putProject } from "@/lib/db/projects";
import { MAX_PROJECT_BYTES, ProjectShape } from "@/lib/projects/remote-schema";
import type { WorkspaceProject } from "@/types/project";

type Context = { params: Promise<{ id: string }> };
const NO_STORE = { "Cache-Control": "no-store" };

const PutSchema = z.object({
  baseVersion: z.number().int().min(0),
  project: ProjectShape,
});

async function projectId(context: Context): Promise<string | null> {
  const { id } = await context.params;
  return /^[\w-]{1,100}$/.test(id) ? id : null;
}

export async function GET(request: NextRequest, context: Context) {
  return withDatabase(async () => {
    const guard = await requireUser(request);
    if (guard.error) return guard.error;
    const id = await projectId(context);
    if (!id) return NextResponse.json({ error: "Invalid project id." }, { status: 400 });
  
    const stored = await getProject(guard.user.id, id);
    if (!stored) return NextResponse.json({ error: "Project not found." }, { status: 404 });
    return NextResponse.json(stored, { headers: NO_STORE });
  });
}

export async function PUT(request: NextRequest, context: Context) {
  return withDatabase(async () => {
    const guard = await requireUser(request, { write: true });
    if (guard.error) return guard.error;
    const id = await projectId(context);
    if (!id) return NextResponse.json({ error: "Invalid project id." }, { status: 400 });
  
    if (Number(request.headers.get("content-length") ?? 0) > MAX_PROJECT_BYTES) {
      return NextResponse.json({ error: "This request is too large." }, { status: 413 });
    }
    const raw = await request.text();
    if (Buffer.byteLength(raw, "utf8") > MAX_PROJECT_BYTES) {
      return NextResponse.json({ error: "This project is too large to sync." }, { status: 413 });
    }
    let body: unknown;
    try {
      body = JSON.parse(raw);
    } catch {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }
    const parsed = PutSchema.safeParse(body);
    if (!parsed.success || parsed.data.project.id !== id) {
      return NextResponse.json({ error: "Invalid project." }, { status: 400 });
    }
  
    const result = await putProject(guard.user.id, parsed.data.project as unknown as WorkspaceProject, parsed.data.baseVersion);
    if (result.ok) return NextResponse.json({ version: result.version }, { headers: NO_STORE });
    return NextResponse.json({ error: "conflict", server: result.conflict }, { status: 409, headers: NO_STORE });
  });
}

export async function DELETE(request: NextRequest, context: Context) {
  return withDatabase(async () => {
    const guard = await requireUser(request, { write: true });
    if (guard.error) return guard.error;
    const id = await projectId(context);
    if (!id) return NextResponse.json({ error: "Invalid project id." }, { status: 400 });
  
    await deleteProject(guard.user.id, id);
    return NextResponse.json({ deleted: true }, { headers: NO_STORE });
  });
}
