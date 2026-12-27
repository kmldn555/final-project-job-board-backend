// [BE] src/utils/query.util.ts
import { Prisma } from "../generated/prisma/client.js";
import { ApplicantListQuery } from "../validators/applicant.validator.js";

export const buildBirthDateRangeFromAge = (
  minAge?: number,
  maxAge?: number
): Prisma.DateTimeNullableFilter | undefined => {
  if (minAge === undefined && maxAge === undefined) return undefined;
  const now = new Date();
  const range: Prisma.DateTimeNullableFilter = {};
  if (minAge !== undefined) {
    range.lte = new Date(now.getFullYear() - minAge, now.getMonth(), now.getDate(), 23, 59, 59);
  }
  if (maxAge !== undefined) {
    range.gte = new Date(now.getFullYear() - maxAge - 1, now.getMonth(), now.getDate() + 1, 0, 0, 0);
  }
  return range;
};

export const buildApplicantWhereClause = (
  jobPostingId: bigint,
  query: ApplicantListQuery
): Prisma.JobApplicationWhereInput => {
  const birthDate = buildBirthDateRangeFromAge(query.minAge, query.maxAge);
  const hasProfileFilter = Boolean(birthDate || query.education);
  const hasUserFilter = Boolean(query.name || hasProfileFilter);

  return {
    jobPostingId,
    // Lamaran yang belum selesai pre-selection test atau sudah ditarik tidak
    // masuk antrean review perusahaan kecuali difilter secara eksplisit.
    status: query.status
      ? query.status
      : { notIn: ["PENDING_TEST", "WITHDRAWN"] },
    ...(query.maxExpectedSalary !== undefined && { expectedSalary: { lte: query.maxExpectedSalary } }),
    ...(hasUserFilter && {
      user: {
        ...(query.name && { fullName: { contains: query.name, mode: "insensitive" } }),
        ...(hasProfileFilter && {
          userProfile: {
            ...(birthDate && { birthDate }),
            ...(query.education && {
              educationLevel: { equals: query.education, mode: "insensitive" },
            }),
          },
        }),
      },
    }),
  };
};