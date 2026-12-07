import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateGroundedEmailDraft } from "@/lib/email/generator";
import { guardJsonRequest } from "@/lib/security/guard";
import { AnalysisResult, EditableProjectBrief } from "@/types/analysis";

const DraftRequestSchema = z.object({
  template: z.enum([
    "clarification_request",
    "follow_up_reminder",
    "confirmed_scope",
    "project_summary",
    "scope_approval",
    "meeting_request",
    "custom",
  ]),
  tone: z.enum(["professional", "friendly", "concise"]).default("professional"),
  modifier: z.enum(["normal", "shorten", "expand"]).default("normal"),
  analysis: z.any(),
  brief: z.any(),
});

export async function POST(request: NextRequest) {
  const guard = await guardJsonRequest(request, { scope: "draft", maxBytes: 512 * 1024 });
  if (!guard.ok) return guard.response;
  try {
    const body = guard.body;
    const parsed = DraftRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid draft request payload." },
        { status: 400 }
      );
    }

    const draft = generateGroundedEmailDraft({
      template: parsed.data.template,
      tone: parsed.data.tone,
      modifier: parsed.data.modifier,
      analysis: parsed.data.analysis as AnalysisResult,
      brief: parsed.data.brief as EditableProjectBrief,
    });

    return NextResponse.json(draft, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: "Failed to generate email draft." },
      { status: 500 }
    );
  } finally {
    await guard.release();
  }
}
