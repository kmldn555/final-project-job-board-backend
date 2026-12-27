// [BE] src/validators/publicJob.validator.ts
import { z } from "zod";
import {
  EMPLOYMENT_TYPES,
  JOB_CATEGORY_IDS,
  WORK_MODES,
} from "../constants/jobAttributes.js";

const emptyToUndefined = (value: unknown) =>
  value === "" || value === undefined || value === null ? undefined : value;

const optionalText = (max: number) =>
  z.preprocess(emptyToUndefined, z.string().trim().max(max).optional());

const optionalNumber = (min: number, max: number) =>
  z.preprocess(
    emptyToUndefined,
    z.coerce.number().min(min).max(max).optional(),
  );

const dateText = z.preprocess(
  emptyToUndefined,
  z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD")
    .optional(),
);

export const publicJobQuerySchema = z
  .object({
    page: z.preprocess(
      emptyToUndefined,
      z.coerce.number().int().min(1).default(1),
    ),
    limit: z.preprocess(
      emptyToUndefined,
      z.coerce.number().int().min(1).max(50).default(8),
    ),
    keyword: optionalText(120),
    category: z.preprocess(
      emptyToUndefined,
      z.enum(JOB_CATEGORY_IDS, { message: "Kategori tidak dikenal" }).optional(),
    ),
    company: optionalText(120),
    city: optionalText(80),
    employmentType: z.preprocess(
      emptyToUndefined,
      z.enum(EMPLOYMENT_TYPES, { message: "Tipe pekerjaan tidak dikenal" }).optional(),
    ),
    workMode: z.preprocess(
      emptyToUndefined,
      z.enum(WORK_MODES, { message: "Work mode tidak dikenal" }).optional(),
    ),
    postedWithin: z.preprocess(
      emptyToUndefined,
      z.enum(["24h", "7d", "30d"]).optional(),
    ),
    postedFrom: dateText,
    postedTo: dateText,
    latitude: optionalNumber(-90, 90),
    longitude: optionalNumber(-180, 180),
    radiusKm: optionalNumber(0, 500),
    sort: z.preprocess(
      emptyToUndefined,
      z.enum(["newest", "oldest", "distance"]).default("newest"),
    ),
  })
  .refine(
    (query) =>
      (query.latitude === undefined) === (query.longitude === undefined),
    {
      message: "Latitude dan longitude harus dikirim bersamaan",
      path: ["latitude"],
    },
  );

export const publicCompanyQuerySchema = z.object({
  page: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).default(1),
  ),
  limit: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).max(50).default(12),
  ),
  search: optionalText(120),
  city: optionalText(80),
  sort: z.preprocess(
    emptyToUndefined,
    z.enum(["name", "newest", "jobs", "rating"]).default("name"),
  ),
});

export const SAVED_JOB_SORT_OPTIONS = [
  "saved_desc",
  "saved_asc",
  "deadline_asc",
  "newest",
] as const;

export const SAVED_JOB_STATUS_OPTIONS = ["all", "open", "closed"] as const;

export const savedJobQuerySchema = z.object({
  page: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).default(1),
  ),
  limit: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).max(50).default(8),
  ),
  keyword: optionalText(120),
  status: z.preprocess(
    emptyToUndefined,
    z.enum(SAVED_JOB_STATUS_OPTIONS).default("all"),
  ),
  sort: z.preprocess(
    emptyToUndefined,
    z.enum(SAVED_JOB_SORT_OPTIONS).default("saved_desc"),
  ),
});

export type PublicJobQuery = z.infer<typeof publicJobQuerySchema>;
export type PublicCompanyQuery = z.infer<typeof publicCompanyQuerySchema>;
export type SavedJobQuery = z.infer<typeof savedJobQuerySchema>;

export const paginationQuerySchema = z.object({
  page: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).default(1),
  ),
  limit: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).max(50).default(8),
  ),
});

export type PaginationQuery = z.infer<typeof paginationQuerySchema>;
