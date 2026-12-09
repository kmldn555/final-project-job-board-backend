// [BE] src/services/job.service.ts
import { ApiError } from "../utils/api-error.js";
import { buildPaginationMeta } from "../utils/response.util.js";
import { uploadBufferToCloudinary } from "../config/cloudinary.js";
import { JobListQuery, UpsertJobInput } from "../validators/job.validator.js";
import * as jobRepo from "../repositories/job.repository.js";

const toBigIntId = (id: string, label = "ID"): bigint => {
  try {
    return BigInt(id);
  } catch {
    throw new ApiError(`Invalid ${label} format`, 400);
  }
};

const serializeJob = <T extends { id: bigint; companyId: bigint; preSelectionTest?: { id: bigint; passingScore: number } | null }>(job: T) => ({
  ...job,
  id: job.id.toString(),
  companyId: job.companyId.toString(),
  ...(job.preSelectionTest !== undefined && {
    preSelectionTest: job.preSelectionTest
      ? { ...job.preSelectionTest, id: job.preSelectionTest.id.toString() }
      : null,
  }),
});

const resolveCompanyId = async (userId: string): Promise<bigint> => {
  const company = await jobRepo.findCompanyByAdminId(toBigIntId(userId, "User ID"));
  if (!company) throw new ApiError("Company profile not found for this admin", 404);
  return company.id;
};

export const getCompanyJobsService = async (userId: string, query: JobListQuery) => {
  const companyId = await resolveCompanyId(userId);
  const [rows, totalItems] = await Promise.all([
    jobRepo.findJobsByCompany(companyId, query),
    jobRepo.countJobsByCompany(companyId, query),
  ]);
  return {
    items: rows.map(serializeJob),
    meta: buildPaginationMeta(totalItems, query.page, query.limit),
  };
};

export const getJobDetailService = async (userId: string, jobIdStr: string) => {
  const companyId = await resolveCompanyId(userId);
  const job = await jobRepo.findJobById(toBigIntId(jobIdStr, "Job ID"), companyId);
  if (!job) throw new ApiError("Job posting not found", 404);
  return serializeJob(job);
};

export const createJobService = async (
  userId: string,
  payload: UpsertJobInput,
  file?: Express.Multer.File
) => {
  const companyId = await resolveCompanyId(userId);
  const bannerUrl = file ? await uploadBufferToCloudinary(file) : payload.bannerUrl;
  const created = await jobRepo.createJobRecord(companyId, { ...payload, bannerUrl });
  return serializeJob(created);
};

export const updateJobService = async (
  userId: string,
  jobIdStr: string,
  payload: UpsertJobInput,
  file?: Express.Multer.File
) => {
  const existing = await getJobDetailService(userId, jobIdStr);
  const bannerUrl = file
    ? await uploadBufferToCloudinary(file)
    : payload.bannerUrl ?? existing.bannerUrl ?? undefined;
  const updated = await jobRepo.updateJobRecord(BigInt(existing.id), { ...payload, bannerUrl });
  return serializeJob(updated);
};

export const togglePublishJobService = async (userId: string, jobIdStr: string) => {
  const existing = await getJobDetailService(userId, jobIdStr);
  const updated = await jobRepo.updateJobRecord(BigInt(existing.id), {
    isPublished: !existing.isPublished,
  });
  return serializeJob(updated);
};

export const deleteJobService = async (userId: string, jobIdStr: string) => {
  const existing = await getJobDetailService(userId, jobIdStr);
  await jobRepo.softDeleteJobRecord(BigInt(existing.id));
};