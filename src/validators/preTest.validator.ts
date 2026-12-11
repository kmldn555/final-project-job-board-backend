// [BE] src/validators/preTest.validator.ts
import { z } from "zod";

export const pretestOptionInputSchema = z.object({
  option: z.string().trim().min(1, "Option text is required"),
  isCorrect: z.boolean(),
});

export const preTestQuestionInputSchema = z.object({
  questionText: z.string().trim().min(5, "Question must be at least 5 characters"),
  options: z
    .array(pretestOptionInputSchema)
    .length(4, "Each question must have exactly 4 options")
    .refine((opts) => opts.filter((o) => o.isCorrect).length === 1, {
      message: "Each question must have exactly 1 correct answer",
    }),
});

export const savePreTestSchema = z.object({
  passingScore: z.coerce.number().int().min(1).max(100).default(70),
  questions: z
    .array(preTestQuestionInputSchema)
    .length(25, "Pre-selection test must contain exactly 25 questions"),
});

export const submitPreTestSchema = z.object({
  answers: z
    .array(
      z.object({
        questionId: z.string().min(1, "Question ID is required"),
        selectedOptionId: z.string().min(1, "Selected option ID is required"),
      })
    )
    .length(25, "You must answer all 25 questions before submitting"),
});

export type PreTestQuestionInput = z.infer<typeof preTestQuestionInputSchema>;
export type SavePreTestInput = z.infer<typeof savePreTestSchema>;
export type SubmitPreTestInput = z.infer<typeof submitPreTestSchema>;