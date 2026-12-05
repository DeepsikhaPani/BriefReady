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

export const RawAIRequirementSchema = z.object({
  id: z.string().optional(),
  title: z.string().min(1),
  description: z.string().min(1),
  category: z.string().min(1),
  status: RequirementStatusSchema,
  evidence: z.string().nullable().optional(),
  reason: z.string().optional().default(""),
  priority: PriorityLevelSchema.optional().default("medium"),
});

export const RawAIAmbiguitySchema = z.object({
  id: z.string().optional(),
  phrase: z.string().min(1),
  issue: z.string().min(1),
  clarification: z.string().min(1),
  question: z.string().optional(),
  priority: PriorityLevelSchema.optional().default("medium"),
});

export const RawAIMissingInfoSchema = z.object({
  id: z.string().optional(),
  field: z.string().min(1),
  reason: z.string().min(1),
  question: z.string().min(1),
  priority: PriorityLevelSchema.optional().default("high"),
});

export const RawAIClarificationQuestionSchema = z.object({
  id: z.string().optional(),
  question: z.string().min(1),
  priority: PriorityLevelSchema.optional().default("medium"),
  impactArea: z.string().optional().default("Project Scope"),
  whyItMatters: z.string().min(1),
  sourceType: z
    .enum(["ambiguity", "missing", "unclear_requirement"])
    .optional()
    .default("missing"),
});

export const RawAIDeliverableSchema = z.object({
  id: z.string().optional(),
  title: z.string().min(1),
  description: z.string().min(1),
  status: z.enum(["confirmed", "unclear"]).optional().default("confirmed"),
  evidence: z.string().nullable().optional(),
  reason: z.string().optional().default(""),
});

export const RawAIAnalysisResponseSchema = z.object({
  project_title: z.string().min(1),
  project_summary: z.string().min(1),
  requirements: z.array(RawAIRequirementSchema).default([]),
  ambiguities: z.array(RawAIAmbiguitySchema).default([]),
  missing_information: z.array(RawAIMissingInfoSchema).default([]),
  deliverables: z.array(RawAIDeliverableSchema).default([]),
  clarification_questions: z.array(RawAIClarificationQuestionSchema).default([]),
  confirmed_objectives: z.array(z.string()).default([]),
  confirmed_constraints: z.array(z.string()).default([]),
  confirmed_timeline: z.string().nullable().optional(),
  confirmed_responsibilities: z.array(z.string()).default([]),
  acceptance_criteria: z.string().nullable().optional(),
  open_decisions: z.array(z.string()).default([]),
  scope_clarification_notes: z.array(z.string()).default([]),
});

export type RawAIAnalysisResponse = z.infer<typeof RawAIAnalysisResponseSchema>;
