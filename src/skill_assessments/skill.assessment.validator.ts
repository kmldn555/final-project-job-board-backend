import { z } from "zod";

export const getAssessmentsQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  take: z.coerce.number().int().positive().max(100).default(5),
  search: z.string().trim().max(100).default(""),
  status: z.enum(["PUBLISHED", "DRAFT"]).optional(),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});

export type AssessmentQueryParams = z.infer<typeof getAssessmentsQuerySchema>;

export type CreateAssessmentRequestInput =
  | (CreateAssessmentDraftInput & {
      status: "DRAFT";
    })
  | (PublishAssessmentInput & {
      status: "PUBLISHED";
    });

// QUESTION SCHEMA
const questionSchema = z.object({
  questionText: z.string().trim(),

  options: z.object({
    A: z.string().trim(),
    B: z.string().trim(),
    C: z.string().trim(),
  }),

  correctAnswer: z.enum(["A", "B", "C"]).or(z.literal("")),
});

// BASE ASSESSMENT SCHEMA

const baseAssessmentSchema = z.object({
  title: z.string().trim().min(1, "Assessment title is required"),

  description: z
    .string()
    .trim()
    .min(1, "Description is required")
    .max(500, "Description must not exceed 500 characters"),

  skillName: z.string().trim().min(1, "Skill name is required"),

  badgeName: z.string().trim().default(""),

  questions: z
    .array(questionSchema)
    .max(25, "Maximum 25 questions allowed")
    .default([]),
});

// DRAFT VALIDATION
export const createAssessmentDraftSchema = baseAssessmentSchema;

// PUBLISH VALIDATION
export const assessmentStatusSchema = z.enum(["DRAFT", "PUBLISHED"]);

const publishQuestionSchema = questionSchema.superRefine((question, ctx) => {
  if (!question.questionText.trim()) {
    ctx.addIssue({
      code: "custom",
      message: "Question is required",
      path: ["questionText"],
    });
  }

  (["A", "B", "C"] as const).forEach((option) => {
    if (!question.options[option].trim()) {
      ctx.addIssue({
        code: "custom",
        message: `Option ${option} is required`,
        path: ["options", option],
      });
    }
  });

  if (!question.correctAnswer) {
    ctx.addIssue({
      code: "custom",
      message: "Please select the correct answer",
      path: ["correctAnswer"],
    });
  }
});

export const publishAssessmentSchema = baseAssessmentSchema.extend({
  badgeName: z.string().trim().min(1, "Badge name is required"),

  questions: z
    .array(publishQuestionSchema)
    .length(25, "Assessment must contain exactly 25 questions"),
});

export type CreateAssessmentDraftInput = z.infer<
  typeof createAssessmentDraftSchema
>;

export type PublishAssessmentInput = z.infer<typeof publishAssessmentSchema>;

// validasi fitur edit

const updateOptionSchema = z.object({
  id: z
    .string()
    .regex(/^[1-9]\d*$/)
    .optional(),
  optionText: z.string().trim(),
});

const updateQuestionSchema = z.object({
  id: z
    .string()
    .regex(/^[1-9]\d*$/)
    .optional(),
  questionText: z.string().trim(),
  options: z.object({
    A: updateOptionSchema,
    B: updateOptionSchema,
    C: updateOptionSchema,
  }),
  correctAnswer: z.enum(["A", "B", "C"]).or(z.literal("")),
});

const updatePublishQuestionSchema = updateQuestionSchema.superRefine(
  (question, ctx) => {
    if (!question.questionText.trim()) {
      ctx.addIssue({
        code: "custom",
        message: "Question is required",
        path: ["questionText"],
      });
    }

    (["A", "B", "C"] as const).forEach((label) => {
      if (!question.options[label].optionText.trim()) {
        ctx.addIssue({
          code: "custom",
          message: `Option ${label} is required`,
          path: ["options", label, "optionText"],
        });
      }
    });

    if (!question.correctAnswer) {
      ctx.addIssue({
        code: "custom",
        message: "Please select the correct answer",
        path: ["correctAnswer"],
      });
    }
  },
);

const updateBaseAssessmentSchema = baseAssessmentSchema
  .omit({ questions: true })
  .extend({
    questions: z.array(updateQuestionSchema).max(25).default([]),
    removeBadge: z.preprocess((value) => {
      if (value === "true") return true;
      if (value === "false") return false;
      return value;
    }, z.boolean().default(false)),
  });

// Update Draft
export const updateAssessmentDraftSchema = updateBaseAssessmentSchema;

// Update Published
export const updateAssessmentPublishSchema = updateBaseAssessmentSchema.extend({
  badgeName: z.string().trim().min(1, "Badge name is required"),
  questions: z
    .array(updatePublishQuestionSchema)
    .length(25, "Assessment must contain exactly 25 questions"),
});

export type UpdateAssessmentRequestInput =
  | (z.infer<typeof updateAssessmentDraftSchema> & {
      status: "DRAFT";
    })
  | (z.infer<typeof updateAssessmentPublishSchema> & {
      status: "PUBLISHED";
    });
