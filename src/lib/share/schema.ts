import crypto from "crypto";
import { z } from "zod";

/** A review snapshot is small: a brief plus its requirements and questions. */
export const MAX_SHARE_BYTES = 512 * 1024;
export const MAX_REVIEW_UPDATE_BYTES = 64 * 1024;
export const MAX_COMMENTS_PER_LINK = 100;

const id = z.string().trim().min(1).max(100);
const shortText = (max: number) => z.string().max(max);

/** Only the fields the client page shows are stored; internal fields are dropped. */
export const SharedRequirementSchema = z.object({
  id,
  title: shortText(300).min(1),
  description: shortText(2000).default(""),
  category: shortText(120).default(""),
  status: z.enum(["confirmed", "unclear", "missing"]).catch("unclear"),
  priority: z.enum(["high", "medium", "low"]).catch("medium"),
  evidence: shortText(2000).nullable().optional().transform((v) => v ?? null),
  evidenceVerified: z.boolean().optional().default(false),
  reason: shortText(1000).optional().default(""),
});

export const SharedQuestionSchema = z.object({
  id,
  question: shortText(1000).min(1),
  priority: z.enum(["high", "medium", "low"]).catch("medium"),
  impactArea: shortText(120).default(""),
  whyItMatters: shortText(1000).default(""),
  sourceType: z.enum(["ambiguity", "missing", "unclear_requirement"]).catch("missing"),
  answerOptions: z.array(shortText(200)).max(6).optional(),
});

const briefText = z.object({
  value: shortText(5000),
  isConfirmed: z.boolean(),
  source: z.enum(["extracted", "to_be_confirmed", "user_edited"]),
  originalValue: shortText(5000).default(""),
});
const briefList = z
  .array(
    z.object({
      id,
      text: shortText(2000),
      source: z.enum(["extracted", "user_edited", "user_added"]),
      originalText: shortText(2000).optional(),
      evidence: shortText(2000).nullable().optional(),
    })
  )
  .max(100)
  // Blank rows are editing leftovers, not content.
  .transform((items) => items.filter((item) => item.text.trim().length > 0));

export const SharedBriefSchema = z.object({
  projectTitle: briefText,
  projectOverview: briefText,
  confirmedObjectives: briefList,
  confirmedDeliverables: briefList,
  confirmedFeatures: briefList,
  confirmedConstraints: briefList,
  confirmedTimeline: briefText,
  confirmedResponsibilities: briefList,
  acceptanceCriteria: briefText,
  openDecisions: briefList,
  scopeClarificationNotes: briefList,
});

export const CreateShareSchema = z.object({
  projectId: id,
  projectName: z.string().trim().min(1).max(200),
  projectDescription: z.string().max(2000).default(""),
  status: z.enum(["draft", "awaiting_review", "approved", "changes_requested"]).default("awaiting_review"),
  requirements: z.array(SharedRequirementSchema).max(200).default([]),
  clarificationQuestions: z.array(SharedQuestionSchema).max(200).default([]),
  brief: SharedBriefSchema.nullable().default(null),
  existingToken: z.string().regex(/^[a-f0-9]{32,64}$/).optional(),
  /** Proof that the caller created the link; required to update it. */
  ownerKey: z.string().min(16).max(200).optional(),
});

export const UpdateReviewSchema = z.object({
  clientName: z.string().trim().min(1, "Please add your name before sending.").max(120),
  questionAnswers: z.record(id, z.string().max(4000)).optional(),
  requirementApprovals: z.record(id, z.enum(["approved", "changes_requested"])).optional(),
  requirementNotes: z.record(id, z.string().max(1000)).optional(),
  overallStatus: z.enum(["approved", "changes_requested"]).optional(),
  comment: z.string().max(2000).optional(),
});

export function newOwnerKey(): string {
  return crypto.randomBytes(24).toString("base64url");
}

export function hashOwnerKey(key: string): string {
  return crypto.createHash("sha256").update(key).digest("hex");
}

export function ownerKeyMatches(key: string | undefined | null, hash: string | undefined): boolean {
  if (!key || !hash) return false;
  const a = Buffer.from(hashOwnerKey(key), "hex");
  const b = Buffer.from(hash, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** Only keep answers/decisions for questions and requirements that are actually in the link. */
export function keepKnownKeys<T>(record: Record<string, T> | undefined, allowed: Set<string>): Record<string, T> {
  return Object.fromEntries(Object.entries(record ?? {}).filter(([key]) => allowed.has(key)));
}

export { clientFacingText } from "./client-text";
