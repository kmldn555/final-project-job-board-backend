// [BE] src/repositories/job.repository.ts
import { Prisma } from "../generated/prisma/client.js";
import { prisma } from "../lib/prisma.js";
import { JobListQuery, UpsertJobInput } from "../validators/job.validator.js";

export const findCompanyByAdminId = (adminId: bigint) =>
  prisma.company.findUnique({ where: { adminId } });

export const buildJobWhereClause = (
  companyId: bigint,
  query: JobListQuery
): Prisma.JobPostingWhereInput => ({
  companyId,
  deletedAt: null,
  ...(query.search && { jobTitle: { contains: query.search, mode: "insensitive" } }),
  ...(query.category && { category: query.category }),
});

export const findJobsByCompany = (companyId: bigint, query: JobListQuery) =>
  prisma.jobPosting.findMany({
    where: buildJobWhereClause(companyId, query),
    skip: (query.page - 1) * query.limit,
    take: query.limit,
    orderBy: { [query.sortBy]: query.sortOrder },
    include: { _count: { select: { applications: true } } },
  });

export const countJobsByCompany = (companyId: bigint, query: JobListQuery) =>
  prisma.jobPosting.count({ where: buildJobWhereClause(companyId, query) });

export const findJobById = (id: bigint, companyId: bigint) =>
  prisma.jobPosting.findFirst({
    where: { id, companyId, deletedAt: null },
    include: {
      _count: { select: { applications: true } },
      preSelectionTest: { select: { id: true, passingScore: true } },
    },
  });

export const createJobRecord = (companyId: bigint, data: UpsertJobInput) =>
  prisma.jobPosting.create({ data: { ...data, companyId } });

export const updateJobRecord = (id: bigint, data: Partial<UpsertJobInput>) =>
  prisma.jobPosting.update({ where: { id }, data });

export const softDeleteJobRecord = (id: bigint) =>
  prisma.jobPosting.update({
    where: { id },
    data: { deletedAt: new Date(), isPublished: false },
  });