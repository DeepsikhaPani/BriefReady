import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { callGeminiJson } from "@/lib/analysis/gemini-client";

const RewriteSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().min(1).max(2000),
  originalStatement: z.string().max(2000).optional(),
  category: z.string().max(120).optional(),
});

const RewriteResponseSchema = z.object({
  suggestion: z.string().min(1),
  rationale: z.string().min(1),
  acceptanceCriteria: z.string().min(1),
});

function deterministicRewrite(title: string, description: string): {
  suggestion: string;
  rationale: string;
  acceptanceCriteria: string;
} {
  const clean = description.trim().replace(/\.+$/, "");
  return {
    suggestion: `The system shall implement "${title}" such that ${clean.charAt(0).toLowerCase()}${clean.slice(1)}, with measurable verification under agreed acceptance conditions.`,
    rationale:
      "Converted the statement into a testable, unambiguous requirement while preserving the original client intent.",
    acceptanceCriteria: `Given a valid user or system trigger for "${title}", when the workflow executes, then the expected outcome completes without errors and meets agreed performance/validation thresholds.`,
  };
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = RewriteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input." },
      { status: 400 }
    );
  }

  const { title, description, originalStatement, category } = parsed.data;
  const aiRaw = await callGeminiJson(
    `You are a senior requirements engineer. Rewrite vague client requirements into clear, testable, unambiguous engineering statements. Never invent new scope, prices, dates, or technologies not implied by the input. Return JSON with keys: suggestion, rationale, acceptanceCriteria.`,
    JSON.stringify({ title, description, originalStatement, category }),
    800
  );

  const aiParsed = RewriteResponseSchema.safeParse(aiRaw);
  if (aiParsed.success) {
    return NextResponse.json({
      ...aiParsed.data,
      mode: "ai",
    });
  }

  return NextResponse.json({
    ...deterministicRewrite(title, description),
    mode: "fallback",
  });
}
