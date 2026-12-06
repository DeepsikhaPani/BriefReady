import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/server";
import { getSharedReview, saveSharedReview, SharedReviewPayload } from "@/lib/share/store";

const CreateShareSchema = z.object({
  projectId: z.string().min(1),
  projectName: z.string().min(1).max(200),
  projectDescription: z.string().max(2000).default(""),
  status: z
    .enum(["draft", "awaiting_review", "approved", "changes_requested"])
    .default("awaiting_review"),
  requirements: z.array(z.any()).default([]),
  clarificationQuestions: z.array(z.any()).default([]),
  brief: z.any().nullable().default(null),
  existingToken: z.string().optional(),
});

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = CreateShareSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid share payload." },
      { status: 400 }
    );
  }

  const token =
    parsed.data.existingToken && /^[a-f0-9]{32,64}$/.test(parsed.data.existingToken)
      ? parsed.data.existingToken
      : crypto.randomBytes(24).toString("hex");

  // Re-sharing updates the snapshot but keeps everything the client already sent.
  const previous = parsed.data.existingToken && token === parsed.data.existingToken
    ? await getSharedReview(token)
    : null;

  const payload: SharedReviewPayload = {
    token,
    projectId: parsed.data.projectId,
    projectName: parsed.data.projectName,
    projectDescription: parsed.data.projectDescription,
    status:
      parsed.data.status === "draft" ? "awaiting_review" : parsed.data.status,
    sharedAt: new Date().toISOString(),
    requirements: parsed.data.requirements,
    clarificationQuestions: parsed.data.clarificationQuestions,
    brief: parsed.data.brief,
    clientAnswers: previous?.clientAnswers ?? {},
    clientApprovals: previous?.clientApprovals ?? {},
    clientRequirementNotes: previous?.clientRequirementNotes ?? {},
    comments: previous?.comments ?? [],
    reviewerName: previous?.reviewerName,
    clientUpdatedAt: previous?.clientUpdatedAt,
  };

  // A signed-in sharer owns the link, so it's included in their export and removed with their account.
  const owner = await getSessionUser(request.headers);
  await saveSharedReview(payload, { ownerId: owner?.id });
  return NextResponse.json({
    token,
    reviewPath: `/review/${token}`,
    sharedAt: payload.sharedAt,
  });
}
