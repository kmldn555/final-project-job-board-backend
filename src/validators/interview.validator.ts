// [BE] src/validators/interview.validator.ts
import { z } from "zod";

const emptyToUndefined = (val: unknown) =>
  val === "" || val === undefined || val === null ? undefined : val;

export const interviewListQuerySchema = z.object({
  page: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).default(1)),
  limit: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(50).default(10)),
  jobId: z.preprocess(emptyToUndefined, z.string().trim().optional()),
  search: z.preprocess(emptyToUndefined, z.string().trim().optional()),
  dateFrom: z.preprocess(emptyToUndefined, z.coerce.date().optional()),
  dateTo: z.preprocess(emptyToUndefined, z.coerce.date().optional()),
  sortOrder: z.preprocess(emptyToUndefined, z.enum(["asc", "desc"]).default("asc")),
});

export const interviewSlotSchema = z.object({
  applicationId: z.string().min(1, "Application ID is required"),
  scheduledAt: z.coerce.date(),
  locationOrLink: z.string().trim().min(3, "Location or meeting link is required"),
  notes: z.preprocess(emptyToUndefined, z.string().trim().optional()),
});

export const createBatchInterviewsSchema = z.object({
  items: z
    .array(interviewSlotSchema)
    .min(1, "At least 1 candidate interview slot is required")
    .refine(
      (items) => new Set(items.map((i) => i.scheduledAt.getTime())).size === items.length,
      { message: "Each candidate in a batch must have a distinct interview date & time" }
    ),
});

export const updateInterviewSchema = z.object({
  scheduledAt: z.coerce.date(),
  locationOrLink: z.string().trim().min(3, "Location or meeting link is required"),
  notes: z.preprocess(emptyToUndefined, z.string().trim().optional()),
});

export type InterviewListQuery = z.infer<typeof interviewListQuerySchema>;
export type CreateBatchInterviewsInput = z.infer<typeof createBatchInterviewsSchema>;
export type UpdateInterviewInput = z.infer<typeof updateInterviewSchema>;