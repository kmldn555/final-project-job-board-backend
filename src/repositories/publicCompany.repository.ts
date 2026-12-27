// [BE] src/repositories/publicCompany.repository.ts
import { Prisma } from "../generated/prisma/client.js";
import { prisma } from "../lib/prisma.js";
import type { PublicCompanyQuery } from "../validators/publicJob.validator.js";

const activeJobsCountSelect = (now: Date) => ({
  jobPostings: {
    where: { isPublished: true, deletedAt: null, deadline: { gte: now } },
  },
});

export const buildCompanyWhere = (
  query: PublicCompanyQuery,
): Prisma.CompanyWhereInput => ({
  deletedAt: null,
  ...(query.search && {
    OR: [
      { name: { contains: query.search, mode: "insensitive" } },
      { industry: { contains: query.search, mode: "insensitive" } },
    ],
  }),
  ...(query.city && {
    city: { contains: query.city, mode: "insensitive" },
  }),
});

export const findCompaniesWithJobCount = (
  where: Prisma.CompanyWhereInput,
  now: Date,
) =>
  prisma.company.findMany({
    where,
    orderBy: { name: "asc" },
    include: { _count: { select: activeJobsCountSelect(now) } },
  });

export const findCompanyBySlug = (slug: string, now: Date) =>
  prisma.company.findFirst({
    where: { slug, deletedAt: null },
    include: { _count: { select: activeJobsCountSelect(now) } },
  });

export type CompanyWithJobCount = Awaited<
  ReturnType<typeof findCompaniesWithJobCount>
>[number];

export type CompanyRating = {
  companyId: bigint;
  average: number | null;
  reviewCount: number;
  culture: number | null;
  workLife: number | null;
  facilities: number | null;
  career: number | null;
};

const roundOneDecimal = (value: number | null) =>
  value === null ? null : Math.round(value * 10) / 10;

const averageOf = (values: (number | null)[]): number | null => {
  const valid = values.filter((value): value is number => value !== null);

  if (valid.length === 0) return null;

  return roundOneDecimal(
    valid.reduce((total, value) => total + value, 0) / valid.length,
  );
};

export const findCompanyRatings = async (
  companyIds: bigint[],
): Promise<CompanyRating[]> => {
  if (companyIds.length === 0) return [];

  const grouped = await prisma.companyReview.groupBy({
    by: ["companyId"],
    where: { companyId: { in: companyIds } },
    _avg: {
      ratingCulture: true,
      ratingWorkLife: true,
      ratingFacilities: true,
      ratingCareer: true,
    },
    _count: { _all: true },
  });

  return grouped.map((row) => {
    const culture = roundOneDecimal(row._avg.ratingCulture);
    const workLife = roundOneDecimal(row._avg.ratingWorkLife);
    const facilities = roundOneDecimal(row._avg.ratingFacilities);
    const career = roundOneDecimal(row._avg.ratingCareer);

    return {
      companyId: row.companyId,
      average: averageOf([culture, workLife, facilities, career]),
      reviewCount: row._count._all,
      culture,
      workLife,
      facilities,
      career,
    };
  });
};
