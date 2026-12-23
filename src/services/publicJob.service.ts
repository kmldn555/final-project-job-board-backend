// [BE] src/services/publicJob.service.ts
import { ApiError } from "../utils/api-error.js";
import { buildPaginationMeta } from "../utils/response.util.js";
import {
  buildBoundingBox,
  haversineKm,
  roundDistanceKm,
  type Coordinates,
} from "../utils/geo.js";
import type { Prisma } from "../generated/prisma/client.js";
import * as jobRepo from "../repositories/publicJob.repository.js";
import type {
  PublicJobGeoMeta,
  PublicJobRow,
  SavedJobRow,
} from "../repositories/publicJob.repository.js";
import type {
  PublicJobQuery,
  SavedJobQuery,
} from "../validators/publicJob.validator.js";

const RELATED_JOB_LIMIT = 4;

const toBigIntId = (id: string, label = "ID"): bigint => {
  try {
    return BigInt(id);
  } catch {
    throw new ApiError(`Format ${label} tidak valid`, 400);
  }
};

const serializeCompany = (company: PublicJobRow["company"]) => ({
  id: company.id.toString(),
  name: company.name,
  slug: company.slug,
  logo: company.logo,
  industry: company.industry,
  city: company.city,
  description: company.description,
});

const isJobOpen = (job: PublicJobRow, now: Date) =>
  job.isPublished && job.deletedAt === null && job.deadline >= now;

export const serializePublicJob = (
  job: PublicJobRow,
  distanceKm: number | null = null,
  now: Date = new Date(),
) => ({
  id: job.id.toString(),
  title: job.jobTitle,
  category: job.category,
  city: job.city,
  province: job.province,
  latitude: job.latitude,
  longitude: job.longitude,
  salaryMin: job.salaryMin,
  salaryMax: job.salaryMax,
  tags: job.tags,
  bannerUrl: job.bannerUrl,
  description: job.description,
  deadline: job.deadline,
  createdAt: job.createdAt,
  employmentType: job.employmentType,
  workMode: job.workMode,
  isFeatured: job.isFeatured,
  isOpen: isJobOpen(job, now),
  company: serializeCompany(job.company),
  distanceKm,
});

const hasOrigin = (query: PublicJobQuery): boolean =>
  query.latitude !== undefined && query.longitude !== undefined;

const originOf = (query: PublicJobQuery): Coordinates => ({
  latitude: query.latitude as number,
  longitude: query.longitude as number,
});

/**
 * Remote tidak diperlakukan khusus: semua lowongan berkoordinat dihitung
 * jaraknya dan ikut tersaring radius. Lowongan tanpa koordinat (remote maupun
 * on-site) tidak bisa diverifikasi radiusnya sehingga tersaring saat radius
 * aktif; tanpa radius lowongan tersebut tetap tampil dengan distanceKm null.
 */
const distanceFor = (
  origin: Coordinates,
  latitude: number | null,
  longitude: number | null,
): number | null => {
  if (latitude === null || longitude === null) return null;

  return roundDistanceKm(haversineKm(origin, { latitude, longitude }));
};

type JobMetaWithDistance = {
  meta: PublicJobGeoMeta;
  distanceKm: number | null;
};

const orderByFor = (
  sort: PublicJobQuery["sort"],
): Prisma.JobPostingOrderByWithRelationInput[] => {
  const direction = sort === "oldest" ? "asc" : "desc";

  return [{ createdAt: direction }, { id: direction }];
};

const compareIds = (a: bigint, b: bigint) => (a < b ? -1 : a > b ? 1 : 0);

// "Terbaru"/"terlama" murni mengikuti waktu publikasi. id menjadi
// tie-breaker agar urutan antar halaman stabil saat createdAt sama.
const compareByCreatedAt =
  (sort: PublicJobQuery["sort"]) =>
  (a: JobMetaWithDistance, b: JobMetaWithDistance) => {
    const difference = a.meta.createdAt.getTime() - b.meta.createdAt.getTime();

    if (difference !== 0) return sort === "oldest" ? difference : -difference;

    const idDifference = compareIds(a.meta.id, b.meta.id);

    return sort === "oldest" ? idDifference : -idDifference;
  };

// Sort jarak murni berdasarkan jarak, lalu lowongan terbaru dan id.
const compareDistance = (a: JobMetaWithDistance, b: JobMetaWithDistance) => {
  const aDistance = a.distanceKm ?? Number.POSITIVE_INFINITY;
  const bDistance = b.distanceKm ?? Number.POSITIVE_INFINITY;

  if (aDistance !== bDistance) return aDistance - bDistance;

  const createdDifference =
    b.meta.createdAt.getTime() - a.meta.createdAt.getTime();

  if (createdDifference !== 0) return createdDifference;

  return -compareIds(a.meta.id, b.meta.id);
};

const searchWithoutGeo = async (
  query: PublicJobQuery,
  where: Prisma.JobPostingWhereInput,
  origin: Coordinates | null = null,
) => {
  const [rows, totalItems] = await Promise.all([
    jobRepo.findPublicJobsPage(where, {
      skip: (query.page - 1) * query.limit,
      take: query.limit,
      orderBy: orderByFor(query.sort),
    }),
    jobRepo.countPublicJobs(where),
  ]);

  return {
    items: rows.map((row) =>
      serializePublicJob(
        row,
        origin ? distanceFor(origin, row.latitude, row.longitude) : null,
      ),
    ),
    meta: buildPaginationMeta(totalItems, query.page, query.limit),
  };
};

const searchWithGeo = async (query: PublicJobQuery) => {
  const origin = originOf(query);
  const baseWhere = jobRepo.buildPublicJobWhere(query);
  const radiusKm = query.radiusKm ?? 0;

  // Tanpa radius dan tanpa sort jarak, filter database sudah final: paginasi
  // di database lalu hitung jarak hanya untuk baris halaman.
  if (radiusKm <= 0 && query.sort !== "distance") {
    return searchWithoutGeo(query, baseWhere, origin);
  }

  const where =
    radiusKm > 0
      ? jobRepo.withBoundingBox(baseWhere, buildBoundingBox(origin, radiusKm))
      : baseWhere;

  // Radius/sort jarak butuh haversine exact. Ambil metadata ringan dulu,
  // hitung dan potong halaman di memori, lalu lengkapi hanya baris halaman.
  const candidates = await jobRepo.findPublicJobGeoMeta(where);
  const withDistance: JobMetaWithDistance[] = candidates.map((meta) => ({
    meta,
    distanceKm: distanceFor(origin, meta.latitude, meta.longitude),
  }));
  const matched =
    radiusKm > 0
      ? withDistance.filter(
          (row) => row.distanceKm !== null && row.distanceKm <= radiusKm,
        )
      : withDistance;

  matched.sort(
    query.sort === "distance"
      ? compareDistance
      : compareByCreatedAt(query.sort),
  );

  const start = (query.page - 1) * query.limit;
  const pageMetas = matched.slice(start, start + query.limit);
  const rows = await jobRepo.findPublicJobsByIds(
    pageMetas.map((row) => row.meta.id),
  );
  const rowById = new Map(rows.map((row) => [row.id, row]));

  const items = pageMetas.flatMap(({ meta, distanceKm }) => {
    const row = rowById.get(meta.id);

    return row ? [serializePublicJob(row, distanceKm)] : [];
  });

  return {
    items,
    meta: buildPaginationMeta(matched.length, query.page, query.limit),
  };
};

export const searchPublicJobsService = (query: PublicJobQuery) => {
  // "distance" tidak bermakna tanpa titik asal, jadi jatuh ke urutan terbaru.
  const normalized: PublicJobQuery = hasOrigin(query)
    ? query
    : { ...query, sort: query.sort === "distance" ? "newest" : query.sort };

  if (hasOrigin(normalized)) return searchWithGeo(normalized);

  return searchWithoutGeo(normalized, jobRepo.buildPublicJobWhere(normalized));
};

export const getPublicJobDetailService = async (jobId: string) => {
  const job = await jobRepo.findPublicJobById(toBigIntId(jobId, "Job ID"));

  if (!job) throw new ApiError("Lowongan tidak ditemukan", 404);

  const relatedJobs = await jobRepo.findRelatedJobs(
    job.category,
    job.id,
    RELATED_JOB_LIMIT,
  );

  return {
    ...serializePublicJob(job),
    relatedJobs: relatedJobs.map((row) => serializePublicJob(row)),
  };
};

export const getPublicJobStatsService = async () => {
  const [totalJobs, totalCompanies, totalCities, grouped] = await Promise.all([
    jobRepo.countActiveJobs(),
    jobRepo.countActiveCompanies(),
    jobRepo.countActiveJobCities(),
    jobRepo.groupActiveJobsByCategory(),
  ]);

  return {
    totalJobs,
    totalCompanies,
    totalCities,
    categories: grouped.map((group) => ({
      id: group.category,
      count: group._count._all,
    })),
  };
};

const serializeSavedJob = (row: SavedJobRow, now: Date) => ({
  ...serializePublicJob(row.job, null, now),
  savedAt: row.savedAt,
});

export const saveJobService = async (userId: string, jobId: string) => {
  const job = await jobRepo.findPublicJobById(toBigIntId(jobId, "Job ID"));

  if (!job) throw new ApiError("Lowongan tidak ditemukan", 404);

  await jobRepo.upsertSavedJob(BigInt(userId), job.id);

  return { jobId: job.id.toString(), saved: true };
};

export const unsaveJobService = async (userId: string, jobId: string) => {
  await jobRepo.deleteSavedJob(BigInt(userId), toBigIntId(jobId, "Job ID"));

  return { jobId, saved: false };
};

export const listSavedJobsService = async (
  userId: string,
  query: SavedJobQuery,
) => {
  const [rows, totalItems] = await Promise.all([
    jobRepo.findSavedJobs(
      BigInt(userId),
      query,
      (query.page - 1) * query.limit,
      query.limit,
    ),
    jobRepo.countSavedJobs(BigInt(userId), query),
  ]);

  const now = new Date();

  return {
    items: rows.map((row) => serializeSavedJob(row, now)),
    meta: buildPaginationMeta(totalItems, query.page, query.limit),
  };
};

export const listSavedJobIdsService = async (userId: string) => {
  const rows = await jobRepo.findSavedJobIds(BigInt(userId));

  return rows.map((row) => row.jobId.toString());
};
