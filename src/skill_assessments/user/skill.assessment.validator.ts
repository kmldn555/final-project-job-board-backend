import { z } from "zod";

// User Assessment Listing
export const getUserAssessmentsQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),

  take: z.coerce.number().int().positive().max(100).default(9),

  search: z.string().trim().max(100).optional(),

  skillName: z.string().trim().max(100).optional(),
});

export type UserAssessmentQueryParams = z.infer<
  typeof getUserAssessmentsQuerySchema
>;

// User Assessment Detail
export const getUserAssessmentDetailParamsSchema = z.object({
  id: z
    .string()
    .regex(/^[1-9]\d*$/, "Assessment ID must be a valid positive integer"),
});

export type UserAssessmentDetailParams = z.infer<
  typeof getUserAssessmentDetailParamsSchema
>;

// validasi start user assessment
export const startUserAssessmentParamsSchema = z.object({
  id: z
    .string()
    .regex(/^[1-9]\d*$/, "Assessment ID must be a valid positive integer"),
});

export type StartUserAssessmentParams = z.infer<
  typeof startUserAssessmentParamsSchema
>;

// Save Assessment Answer
export const saveAssessmentAnswerParamsSchema = z.object({
  attemptId: z
    .string()
    .regex(/^[1-9]\d*$/, "Attempt ID must be a valid positive integer"),

  questionId: z
    .string()
    .regex(/^[1-9]\d*$/, "Question ID must be a valid positive integer"),
});

export const saveAssessmentAnswerBodySchema = z.object({
  selectedOptionId: z
    .string()
    .regex(/^[1-9]\d*$/, "Option ID must be a valid positive integer"),
});

export type SaveAssessmentAnswerParams = z.infer<
  typeof saveAssessmentAnswerParamsSchema
>;

export type SaveAssessmentAnswerBody = z.infer<
  typeof saveAssessmentAnswerBodySchema
>;

// Submit Assessment Attempt
export const submitAssessmentAttemptParamsSchema = z.object({
  attemptId: z
    .string()
    .regex(/^[1-9]\d*$/, "Attempt ID must be a valid positive integer"),
});

export type SubmitAssessmentAttemptParams = z.infer<
  typeof submitAssessmentAttemptParamsSchema
>;

// Get User Assessment History
export const getUserAssessmentHistoryQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),

  take: z.coerce.number().int().positive().max(100).default(9),

  search: z.string().trim().max(100).optional(),

  status: z.enum(["PASSED", "FAILED", "IN_PROGRESS"]).optional(),
});

export type UserAssessmentHistoryQueryParams = z.infer<
  typeof getUserAssessmentHistoryQuerySchema
>;

// Assessment Attempt Params
export const assessmentAttemptParamsSchema = z.object({
  attemptId: z
    .string()
    .regex(/^[1-9]\d*$/, "Attempt ID must be a valid positive integer"),
});

export type AssessmentAttemptParams = z.infer<
  typeof assessmentAttemptParamsSchema
>;
