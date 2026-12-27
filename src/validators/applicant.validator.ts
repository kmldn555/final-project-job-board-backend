// [BE] src/validators/applicant.validator.ts
import { z } from "zod";

const emptyToUndefined = (val: unknown) =>
  val === "" || val === undefined || val === null ? undefined : val;

export const APPLICATION_STATUS_ENUM = z.enum([
  "PENDING_TEST",
  "PENDING",
  "PROCESSED",
  "INTERVIEW",
  "ACCEPTED",
  "REJECTED",
  "WITHDRAWN",
]);

export const applicantListQuerySchema = z.object({
  page: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).default(1)),
  limit: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(50).default(10)),
  name: z.preprocess(emptyToUndefined, z.string().trim().optional()),
  minAge: z.preprocess(emptyToUndefined, z.coerce.number().int().min(15).max(80).optional()),
  maxAge: z.preprocess(emptyToUndefined, z.coerce.number().int().min(15).max(80).optional()),
  maxExpectedSalary: z.preprocess(emptyToUndefined, z.coerce.number().int().nonnegative().optional()),
  education: z.preprocess(emptyToUndefined, z.string().trim().optional()),
  status: z.preprocess(emptyToUndefined, APPLICATION_STATUS_ENUM.optional()),
});

export const updateApplicationStatusSchema = z
  .object({
    status: z.enum(["PROCESSED", "INTERVIEW", "ACCEPTED", "REJECTED"]),
    rejectionReason: z.preprocess(emptyToUndefined, z.string().trim().optional()),
  })
  .refine(
    (d) => d.status !== "REJECTED" || (d.rejectionReason && d.rejectionReason.length >= 5),
    {
      message: "Rejection reason (minimum 5 characters) is required when rejecting an applicant",
      path: ["rejectionReason"],
    }
  );

export type ApplicantListQuery = z.infer<typeof applicantListQuerySchema>;
export type UpdateApplicationStatusInput = z.infer<typeof updateApplicationStatusSchema>;