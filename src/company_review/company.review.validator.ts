import { z } from "zod";

export const createCompanyReviewSchema = z
  .object({
    jobApplicationId: z
      .string()
      .regex(/^[1-9]\d*$/, "Invalid job application ID"),
    salaryMin: z.number().int().positive(),
    salaryMax: z.number().int().positive(),
    ratingCulture: z.number().int().min(1).max(5),
    ratingWorkLife: z.number().int().min(1).max(5),
    ratingFacilities: z.number().int().min(1).max(5),
    ratingCareer: z.number().int().min(1).max(5),
    reviewForCompany: z
      .string()
      .trim()
      .min(20, "Review must be at least 20 characters")
      .max(1000, "Review must not exceed 1000 characters"),

    adviceForManagement: z
      .string()
      .trim()
      .min(20, "Advice must be at least 20 characters")
      .max(1000, "Advice must not exceed 1000 characters"),
  })
  .refine((data) => data.salaryMin <= data.salaryMax, {
    message: "Minimum salary must not exceed maximum salary",
    path: ["salaryMax"],
  });

export type CreateCompanyReviewInput = z.infer<
  typeof createCompanyReviewSchema
>;

// untuk validasi data get review
export const getCompanyReviewsQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  take: z.coerce.number().int().positive().max(100).default(10),
  search: z.string().trim().max(100).default(""),
  position: z.string().trim().min(1).max(100).optional(),
  rating: z.enum(["4-5", "3-4", "2-3", "1-2"]).optional(),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});

export type CompanyReviewQueryParams = z.infer<
  typeof getCompanyReviewsQuerySchema
>;
