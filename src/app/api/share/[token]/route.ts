import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSharedReview, saveSharedReview } from "@/lib/share/store";

const UpdateShareSchema = z.object({
  clientName: z.string().min(1).max(120).default("Client Reviewer"),
  questionAnswers: z.record(z.string(), z.string()).optional(),
  requirementApprovals: z
    .record(z.string(), z.enum(["approved", "changes_requested"]))
    .optional(),
  requirementNotes: z.record(z.string(), z.string().max(1000)).optional(),
  overallStatus: z.enum(["approved", "changes_requested"]).optional(),
  comment: z.string().max(2000).optional(),
});

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  if (!/^[a-f0-9]{32,64}$/.test(token)) {
    return NextResponse.json({ error: "Invalid share token." }, { status: 400 });
  }

  const record = await getSharedReview(token);
  if (!record) {
    return NextResponse.json(
      { error: "Share link not found or expired." },
      { status: 404 }
    );
  }

  return NextResponse.json(record);
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  if (!/^[a-f0-9]{32,64}$/.test(token)) {
    return NextResponse.json({ error: "Invalid share token." }, { status: 400 });
  }

  const existing = await getSharedReview(token);
  if (!existing) {
    return NextResponse.json(
      { error: "Share link not found or expired." },
      { status: 404 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = UpdateShareSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid review update." },
      { status: 400 }
    );
  }

  const next = {
    ...existing,
    clientAnswers: {
      ...existing.clientAnswers,
      ...(parsed.data.questionAnswers ?? {}),
    },
    clientApprovals: {
      ...existing.clientApprovals,
      ...(parsed.data.requirementApprovals ?? {}),
    },
    clientRequirementNotes: Object.fromEntries(
      Object.entries({
        ...(existing.clientRequirementNotes ?? {}),
        ...(parsed.data.requirementNotes ?? {}),
      }).filter(([, note]) => note.trim().length > 0)
    ),
    reviewerName: parsed.data.clientName,
    clientUpdatedAt: new Date().toISOString(),
    status: parsed.data.overallStatus ?? existing.status,
    comments: parsed.data.comment?.trim()
      ? [
          {
            id: crypto.randomUUID(),
            targetType: "general" as const,
            author: parsed.data.clientName,
            role: "client" as const,
            comment: parsed.data.comment.trim(),
            createdAt: new Date().toISOString(),
          },
          ...existing.comments,
        ]
      : existing.comments,
  };

  await saveSharedReview(next);
  return NextResponse.json(next);
}
