// [BE] src/validators/preTest.validator.ts
import { z } from "zod";

const optionSchema = z.object({
  option: z.string().trim(),
  isCorrect: z.boolean(),
});

const questionSchema = z.object({
  questionText: z.string().trim(),
  options: z.array(optionSchema).min(2, "Each question must have at least 2 options"),
});

export const savePreTestSchema = z
  .object({
    passingScore: z.coerce.number().int().min(1).max(100).default(70),
    durationMinutes: z.coerce.number().int().min(1).max(300).default(30),
    isPublished: z.boolean().default(false),
    questions: z.array(questionSchema),
  })
  .superRefine((data, ctx) => {
    if (!data.isPublished) return; // Drafts allow incomplete questions
    if (data.questions.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Add at least 1 question before publishing",
        path: ["questions"],
      });
      return;
    }
    data.questions.forEach((q, idx) => {
      const validOpts = q.options.every((o) => o.option.length > 0);
      const correctCount = q.options.filter((o) => o.isCorrect).length;
      if (q.questionText.length < 5 || !validOpts || correctCount !== 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Question #${idx + 1} must have text (min 5 chars), all options filled, and exactly 1 correct answer`,
          path: ["questions", idx],
        });
      }
    });
  });

export const submitPreTestSchema = z.object({
  answers: z.array(
    z.object({
      questionId: z.string().min(1),
      selectedOptionId: z.string().min(1),
    })
  ),
});

export type SavePreTestInput = z.infer<typeof savePreTestSchema>;
export type SubmitPreTestInput = z.infer<typeof submitPreTestSchema>;