import { z } from "zod";

const emptyToUndefined = (value: unknown) =>
  value === "" || value === undefined || value === null ? undefined : value;

export const APPLICATION_STATUSES = [
  "PENDING_TEST",
  "PENDING",
  "PROCESSED",
  "INTERVIEW",
  "ACCEPTED",
  "REJECTED",
  "WITHDRAWN",
] as const;

export const MY_APPLICATION_STATUS_FILTERS = [
  "all",
  ...APPLICATION_STATUSES,
] as const;

export const MY_APPLICATION_SORTS = ["newest", "oldest"] as const;

export const applyJobSchema = z.object({
  expectedSalary: z.coerce
    .number({ error: "Expected salary wajib diisi dan berupa angka" })
    .int("Expected salary harus berupa bilangan bulat")
    .min(1, "Expected salary minimal 1")
    .max(1_000_000_000, "Expected salary terlalu besar"),
});

export const myApplicationsQuerySchema = z.object({
  page: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).default(1),
  ),
  limit: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).max(50).default(8),
  ),
  status: z.preprocess(
    emptyToUndefined,
    z.enum(MY_APPLICATION_STATUS_FILTERS).default("all"),
  ),
  sort: z.preprocess(
    emptyToUndefined,
    z.enum(MY_APPLICATION_SORTS).default("newest"),
  ),
});

export type ApplyJobInput = z.infer<typeof applyJobSchema>;
export type MyApplicationsQuery = z.infer<typeof myApplicationsQuerySchema>;
export type ApplicationStatusValue = (typeof APPLICATION_STATUSES)[number];
