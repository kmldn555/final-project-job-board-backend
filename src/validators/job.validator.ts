// [BE] src/validators/job.validator.ts
import { z } from "zod";
import {
  EMPLOYMENT_TYPES,
  JOB_CATEGORY_IDS,
  WORK_MODES,
} from "../constants/jobAttributes.js";

const emptyToUndefined = (val: unknown) =>
  val === "" || val === undefined || val === null ? undefined : val;

const parseTagsInput = (val: unknown): string[] => {
  if (Array.isArray(val)) return val.map(String).filter(Boolean);
  if (typeof val === "string") return val.split(",").map((s) => s.trim()).filter(Boolean);
  return [];
};

const parseBooleanInput = (val: unknown): boolean =>
  val === true || val === "true" || val === "1";

const parseOptionalNumber = (val: unknown): number | undefined =>
  val === "" || val === undefined || val === null ? undefined : Number(val);

export const jobListQuerySchema = z.object({
  page: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).default(1)),
  limit: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(50).default(10)),
  search: z.preprocess(emptyToUndefined, z.string().trim().optional()),
  category: z.preprocess(emptyToUndefined, z.string().trim().optional()),
  sortBy: z.preprocess(emptyToUndefined, z.enum(["createdAt", "deadline", "jobTitle"]).default("createdAt")),
  sortOrder: z.preprocess(emptyToUndefined, z.enum(["asc", "desc"]).default("desc")),
});

export const upsertJobSchema = z
  .object({
    jobTitle: z.string().trim().min(3, "Job title must be at least 3 characters"),
    description: z.string().trim().min(10, "Job description must be at least 10 characters"),
    category: z.enum(JOB_CATEGORY_IDS, { message: "Kategori tidak dikenal" }),
    province: z.preprocess(emptyToUndefined, z.string().trim().optional()),
    city: z.string().trim().min(2, "City is required"),
    latitude: z.preprocess(parseOptionalNumber, z.number().min(-90).max(90).optional()),
    longitude: z.preprocess(parseOptionalNumber, z.number().min(-180).max(180).optional()),
    deadline: z.coerce.date({ message: "Invalid application deadline date" }),
    tags: z.preprocess(parseTagsInput, z.array(z.string()).min(1, "At least 1 skill tag is required")),
    salaryMin: z.preprocess(parseOptionalNumber, z.number().int().nonnegative().optional()),
    salaryMax: z.preprocess(parseOptionalNumber, z.number().int().nonnegative().optional()),
    bannerUrl: z.preprocess(emptyToUndefined, z.string().optional()),
    isPublished: z.preprocess(parseBooleanInput, z.boolean().default(false)),
    hasPreSelectionTest: z.preprocess(parseBooleanInput, z.boolean().default(false)),
    employmentType: z.preprocess(
      emptyToUndefined,
      z.enum(EMPLOYMENT_TYPES, { message: "Tipe pekerjaan tidak dikenal" }).default("Full-time"),
    ),
    workMode: z.preprocess(
      emptyToUndefined,
      z.enum(WORK_MODES, { message: "Work mode tidak dikenal" }).default("On-site"),
    ),
    isFeatured: z.preprocess(parseBooleanInput, z.boolean().default(false)),
  })
  .refine((d) => d.salaryMin === undefined || d.salaryMax === undefined || d.salaryMax >= d.salaryMin, {
    message: "Maximum salary must be greater than or equal to minimum salary",
    path: ["salaryMax"],
  });

export type JobListQuery = z.infer<typeof jobListQuerySchema>;
export type UpsertJobInput = z.infer<typeof upsertJobSchema>;