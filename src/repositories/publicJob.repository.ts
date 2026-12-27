import { Prisma } from "../generated/prisma/client.js";
import { prisma } from "../lib/prisma.js";
import type {
  PublicJobQuery,
  SavedJobQuery,
} from "../validators/publicJob.validator.js";
import type { BoundingBox } from "../utils/geo.js";

export const publicJobInclude = {
  company: {
    select: {
      id: true,
      name: true,
      slug: true,
      logo: true,
      industry: true,
      city: true,
      description: true,
    },
  },
} satisfies Prisma.JobPostingInclude;

export type PublicJobRow = Prisma.JobPostingGetPayload<{
  include: typeof publicJobInclude;
}>;

/** Lowongan yang boleh tampil di halaman publik. */
export const activeJobWhere = (
  now = new Date(),
): Prisma.JobPostingWhereInput => ({
  deletedAt: null,
  isPublished: true,
  deadline: { gte: now },
  company: { deletedAt: null },
});

const HOURS_BY_RANGE: Record<string, number> = {
  "24h": 24,
  "7d": 24 * 7,
  "30d": 24 * 30,
};

const startOfDay = (value?: string) =>
  value ? new Date(`${value}T00:00:00.000Z`) : undefined;

const endOfDay = (value?: string) =>
  value ? new Date(`${value}T23:59:59.999Z`) : undefined;

const buildCreatedAtFilter = (
  query: PublicJobQuery,
): Prisma.DateTimeFilter | undefined => {
  const hours = query.postedWithin ? HOURS_BY_RANGE[query.postedWithin] : 0;

  if (hours > 0) {
    return { gte: new Date(Date.now() - hours * 3_600_000) };
  }

  const from = startOfDay(query.postedFrom);
  const to = endOfDay(query.postedTo);

  if (!from && !to) return undefined;

  return { ...(from && { gte: from }), ...(to && { lte: to }) };
};

const buildKeywordFilter = (keyword: string): Prisma.JobPostingWhereInput => ({
  OR: [
    { jobTitle: { contains: keyword, mode: "insensitive" } },
    { description: { contains: keyword, mode: "insensitive" } },
    { city: { contains: keyword, mode: "insensitive" } },
    { tags: { has: keyword } },
    { company: { name: { contains: keyword, mode: "insensitive" } } },
  ],
});

const buildCityFilter = (city: string): Prisma.JobPostingWhereInput => ({
  OR: [
    { city: { contains: city, mode: "insensitive" } },
    { province: { contains: city, mode: "insensitive" } },
  ],
});

export const buildPublicJobWhere = (
  query: PublicJobQuery,
): Prisma.JobPostingWhereInput => {
  const createdAt = buildCreatedAtFilter(query);

  return {
    ...activeJobWhere(),
    ...(query.category && { category: query.category }),
    ...(query.employmentType && { employmentType: query.employmentType }),
    ...(query.workMode && { workMode: query.workMode }),
    ...(query.company && { company: { deletedAt: null, slug: query.company } }),
    ...(query.city && buildCityFilter(query.city)),
    ...(createdAt && { createdAt }),
    ...(query.keyword && { AND: [buildKeywordFilter(query.keyword)] }),
  };
};

// Lowongan tanpa koordinat sengaja ikut terbuang saat filter radius aktif
// karena tidak bisa dihitung jaraknya. Tanpa radius, semua lowongan tampil.
export const withBoundingBox = (
  where: Prisma.JobPostingWhereInput,
  box: BoundingBox,
): Prisma.JobPostingWhereInput => ({
  ...where,
  latitude: { gte: box.minLatitude, lte: box.maxLatitude },
  longitude: { gte: box.minLongitude, lte: box.maxLongitude },
});

export const findPublicJobsPage = (
  where: Prisma.JobPostingWhereInput,
  options: {
    skip: number;
    take: number;
    orderBy:
      | Prisma.JobPostingOrderByWithRelationInput
      | Prisma.JobPostingOrderByWithRelationInput[];
  },
) =>
  prisma.jobPosting.findMany({
    where,
    include: publicJobInclude,
    skip: options.skip,
    take: options.take,
    orderBy: options.orderBy,
  });

export const countPublicJobs = (where: Prisma.JobPostingWhereInput) =>
  prisma.jobPosting.count({ where });

const publicJobGeoMetaSelect = {
  id: true,
  latitude: true,
  longitude: true,
  createdAt: true,
  isFeatured: true,
} satisfies Prisma.JobPostingSelect;

export type PublicJobGeoMeta = Prisma.JobPostingGetPayload<{
  select: typeof publicJobGeoMetaSelect;
}>;

export const findPublicJobGeoMeta = (where: Prisma.JobPostingWhereInput) =>
  prisma.jobPosting.findMany({
    where,
    select: publicJobGeoMetaSelect,
  });

/** Lengkapi baris halaman berdasarkan id yang sudah dihitung dan diurutkan. */
export const findPublicJobsByIds = (ids: bigint[]) => {
  if (ids.length === 0) return Promise.resolve<PublicJobRow[]>([]);

  return prisma.jobPosting.findMany({
    where: { ...activeJobWhere(), id: { in: ids } },
    include: publicJobInclude,
  });
};

export const findPublicJobById = (id: bigint) =>
  prisma.jobPosting.findFirst({
    where: { ...activeJobWhere(), id },
    include: publicJobInclude,
  });

export const findRelatedJobs = async (
  job: Pick<PublicJobRow, "id" | "category" | "companyId">,
  take: number,
): Promise<PublicJobRow[]> => {
  const orderBy: Prisma.JobPostingOrderByWithRelationInput[] = [
    { createdAt: "desc" },
    { id: "desc" },
  ];

  const sameCompany = await prisma.jobPosting.findMany({
    where: {
      ...activeJobWhere(),
      companyId: job.companyId,
      id: { not: job.id },
    },
    include: publicJobInclude,
    orderBy,
    take,
  });

  if (sameCompany.length >= take) {
    return sameCompany;
  }

  const excludedIds = [job.id, ...sameCompany.map((row) => row.id)];
  const sameCategory = await prisma.jobPosting.findMany({
    where: {
      ...activeJobWhere(),
      category: job.category,
      id: { notIn: excludedIds },
    },
    include: publicJobInclude,
    orderBy,
    take: take - sameCompany.length,
  });

  return [...sameCompany, ...sameCategory];
};

export const countActiveJobs = () =>
  prisma.jobPosting.count({ where: activeJobWhere() });

export const countActiveCompanies = (now = new Date()) =>
  prisma.company.count({
    where: {
      deletedAt: null,
      jobPostings: {
        some: { isPublished: true, deletedAt: null, deadline: { gte: now } },
      },
    },
  });

export const countActiveJobCities = async () => {
  const grouped = await prisma.jobPosting.groupBy({
    by: ["city"],
    where: activeJobWhere(),
  });

  return grouped.length;
};

export const groupActiveJobsByCategory = () =>
  prisma.jobPosting.groupBy({
    by: ["category"],
    where: activeJobWhere(),
    _count: { _all: true },
  });

export const upsertSavedJob = (userId: bigint, jobId: bigint) =>
  prisma.saveJob.upsert({
    where: { userId_jobId: { userId, jobId } },
    update: {},
    create: { userId, jobId },
  });

export const deleteSavedJob = (userId: bigint, jobId: bigint) =>
  prisma.saveJob.deleteMany({ where: { userId, jobId } });

const buildSavedJobWhere = (
  userId: bigint,
  query: Pick<SavedJobQuery, "keyword" | "status">,
): Prisma.SaveJobWhereInput => {
  const jobFilters: Prisma.JobPostingWhereInput[] = [];
  const now = new Date();

  if (query.keyword) {
    jobFilters.push({
      OR: [
        { jobTitle: { contains: query.keyword, mode: "insensitive" } },
        { company: { name: { contains: query.keyword, mode: "insensitive" } } },
      ],
    });
  }

  if (query.status === "open") {
    jobFilters.push({
      isPublished: true,
      deletedAt: null,
      deadline: { gte: now },
    });
  } else if (query.status === "closed") {
    jobFilters.push({
      OR: [
        { isPublished: false },
        { deletedAt: { not: null } },
        { deadline: { lt: now } },
      ],
    });
  }

  return {
    userId,
    ...(jobFilters.length > 0 && { job: { is: { AND: jobFilters } } }),
  };
};

const savedJobOrderBy = (
  sort: SavedJobQuery["sort"],
): Prisma.SaveJobOrderByWithRelationInput[] => {
  switch (sort) {
    case "saved_asc":
      return [{ savedAt: "asc" }, { jobId: "asc" }];
    case "deadline_asc":
      return [
        { job: { deadline: "asc" } },
        { savedAt: "desc" },
        { jobId: "desc" },
      ];
    case "newest":
      return [
        { job: { createdAt: "desc" } },
        { savedAt: "desc" },
        { jobId: "desc" },
      ];
    default:
      return [{ savedAt: "desc" }, { jobId: "desc" }];
  }
};

export const countSavedJobs = (
  userId: bigint,
  query: Pick<SavedJobQuery, "keyword" | "status">,
) => prisma.saveJob.count({ where: buildSavedJobWhere(userId, query) });

export const findSavedJobIds = (userId: bigint) =>
  prisma.saveJob.findMany({
    where: { userId },
    select: { jobId: true },
    orderBy: { savedAt: "desc" },
  });

export const findSavedJobs = (
  userId: bigint,
  query: SavedJobQuery,
  skip: number,
  take: number,
) =>
  prisma.saveJob.findMany({
    where: buildSavedJobWhere(userId, query),
    include: { job: { include: publicJobInclude } },
    orderBy: savedJobOrderBy(query.sort),
    skip,
    take,
  });

export type SavedJobRow = Awaited<ReturnType<typeof findSavedJobs>>[number];
