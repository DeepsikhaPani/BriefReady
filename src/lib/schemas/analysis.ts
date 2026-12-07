import { z } from "zod";
import { REQUIREMENT_CATEGORIES } from "@/types/analysis";

export const MIN_REQUEST_LENGTH = 10;
export const MAX_REQUEST_LENGTH = 15000;

export const AnalyzeRequestSchema = z.object({
  requestText: z
    .string()
    .refine((val) => val.trim().length > 0, {
      message: "Please enter a project request before running analysis.",
    })
    .refine((val) => val.trim().length >= MIN_REQUEST_LENGTH, {
      message: `Project request is too short (minimum ${MIN_REQUEST_LENGTH} characters). Please provide a bit more detail.`,
    })
    .refine((val) => val.length <= MAX_REQUEST_LENGTH, {
      message: `Project request exceeds the ${MAX_REQUEST_LENGTH.toLocaleString()} character limit. Please shorten it and try again.`,
    }),
});

export const RequirementStatusSchema = z.enum(["confirmed", "unclear", "missing"]);
export const PriorityLevelSchema = z.enum(["high", "medium", "low"]);
export const RequirementCategorySchema = z.enum(REQUIREMENT_CATEGORIES);

const nullableString = (fallback = "") =>
  z
    .string()
    .nullish()
    .transform((v) => (typeof v === "string" ? v : fallback));

/** An array where items that fail validation are dropped instead of failing the whole response. */
const lenientArray = <T extends z.ZodTypeAny>(item: T) =>
  z
    .array(z.unknown())
    .nullish()
    .transform((v) =>
      (Array.isArray(v) ? v : []).flatMap((entry) => {
        const parsed = item.safeParse(entry);
        return parsed.success ? [parsed.data as z.output<T>] : [];
      })
    );

const nullableStringArray = () =>
  z
    .array(z.string())
    .nullish()
    .transform((v) => (Array.isArray(v) ? v : []));

export const RawAIRequirementSchema = z.object({
  id: z.string().nullish().transform((v) => v ?? undefined),
  title: z.string().min(1),
  description: nullableString("Requirement details pending clarification."),
  category: nullableString("Features and functionality"),
  status: RequirementStatusSchema.nullish().transform((v) => v ?? "unclear"),
  evidence: z.string().nullable().optional(),
  reason: nullableString(""),
  priority: PriorityLevelSchema.nullish().transform((v) => v ?? "medium"),
});

const optionalNullableString = () =>
  z
    .string()
    .nullish()
    .transform((v) => (typeof v === "string" ? v : undefined))
    .optional();

const optionalNullableStringArray = () =>
  z
    .array(z.string())
    .nullish()
    .transform((v) => (Array.isArray(v) ? v : undefined))
    .optional();

export const RawAIAmbiguitySchema = z.object({
  id: z.string().nullish().transform((v) => v ?? undefined),
  phrase: z.string().min(1),
  issue: nullableString("Statement lacks measurable acceptance criteria."),
  clarification: nullableString("Clarify concrete target criteria with client."),
  question: z.string().nullish().transform((v) => v ?? undefined),
  priority: PriorityLevelSchema.nullish().transform((v) => v ?? "medium"),
  questions: optionalNullableStringArray(),
  examples: optionalNullableStringArray(),
  riskIfUnresolved: optionalNullableString(),
});

export const RawAIMissingInfoSchema = z.object({
  id: z.string().nullish().transform((v) => v ?? undefined),
  field: z.string().min(1),
  reason: nullableString("Required for accurate scoping and architecture."),
  question: nullableString("Could you clarify this requirement?"),
  priority: PriorityLevelSchema.nullish().transform((v) => v ?? "high"),
  evidence: z.string().nullable().optional(),
  whyUnclear: optionalNullableString(),
  impact: optionalNullableString(),
  questions: optionalNullableStringArray(),
  examples: optionalNullableStringArray(),
  riskIfUnresolved: optionalNullableString(),
});

export const RawAIClarificationQuestionSchema = z.object({
  id: z.string().nullish().transform((v) => v ?? undefined),
  question: z.string().min(1),
  priority: PriorityLevelSchema.nullish().transform((v) => v ?? "medium"),
  impactArea: nullableString("Project Scope"),
  whyItMatters: nullableString("Helps remove ambiguity before implementation."),
  sourceType: z
    .enum(["ambiguity", "missing", "unclear_requirement"])
    .nullish()
    .transform((v) => v ?? "missing"),
  related_requirement_ids: nullableStringArray(),
  answer_options: nullableStringArray(),
});

export const RawAIKeyFactSchema = z.object({
  label: z.string().min(1),
  value: z.string().nullish().transform((v) => v ?? null),
  status: z
    .enum(["stated", "unclear", "not_stated"])
    .nullish()
    .transform((v) => v ?? "not_stated"),
  evidence: z.string().nullable().optional(),
});

export const RawAIImpliedNeedSchema = z.object({
  title: z.string().min(1),
  why: nullableString(""),
  question: nullableString(""),
});

export const RawAIRiskSchema = z.object({
  title: z.string().min(1),
  detail: nullableString(""),
  severity: PriorityLevelSchema.nullish().transform((v) => v ?? "medium"),
  mitigation: nullableString(""),
  evidence: z.string().nullable().optional(),
});

export const RawAINextActionSchema = z.object({
  title: z.string().min(1),
  detail: nullableString(""),
  kind: z
    .enum(["ask_client", "decide", "prepare", "plan"])
    .nullish()
    .transform((v) => v ?? "ask_client"),
  priority: PriorityLevelSchema.nullish().transform((v) => v ?? "medium"),
  question_ids: nullableStringArray(),
});

export const RawAIDeliverableSchema = z.object({
  id: z.string().nullish().transform((v) => v ?? undefined),
  title: z.string().min(1),
  description: nullableString(""),
  status: z
    .enum(["confirmed", "unclear"])
    .nullish()
    .transform((v) => v ?? "confirmed"),
  evidence: z.string().nullable().optional(),
  reason: nullableString(""),
});

export const RawAIAnalysisResponseSchema = z.object({
  project_title: nullableString("Untitled Project"),
  project_summary: nullableString("Project summary pending clarification."),
  requirements: z
    .array(RawAIRequirementSchema)
    .nullish()
    .transform((v) => v ?? []),
  ambiguities: z
    .array(RawAIAmbiguitySchema)
    .nullish()
    .transform((v) => v ?? []),
  missing_information: z
    .array(RawAIMissingInfoSchema)
    .nullish()
    .transform((v) => v ?? []),
  deliverables: z
    .array(RawAIDeliverableSchema)
    .nullish()
    .transform((v) => v ?? []),
  clarification_questions: z
    .array(RawAIClarificationQuestionSchema)
    .nullish()
    .transform((v) => v ?? []),
  confirmed_objectives: nullableStringArray(),
  confirmed_constraints: nullableStringArray(),
  confirmed_timeline: z.string().nullable().optional(),
  confirmed_responsibilities: nullableStringArray(),
  acceptance_criteria: z.string().nullable().optional(),
  open_decisions: nullableStringArray(),
  scope_clarification_notes: nullableStringArray(),
  key_facts: lenientArray(RawAIKeyFactSchema),
  implied_needs: lenientArray(RawAIImpliedNeedSchema),
  risks: lenientArray(RawAIRiskSchema),
  next_actions: lenientArray(RawAINextActionSchema),
});

export type RawAIAnalysisResponse = z.infer<typeof RawAIAnalysisResponseSchema>;
