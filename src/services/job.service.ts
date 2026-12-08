// [BE] src/services/job.service.ts
import { createApiError } from "../utils/api-error.js";
import { buildPaginationMeta } from "../utils/response.util.js";
import { JobListQuery, UpsertJobInput } from "../validators/job.validator.js";
import * as jobRepo from "../repositories/job.repository.js";

const toBigIntId = (id: string, label = "ID"): bigint => {
  try {
    return BigInt(id);
  } catch {
    throw createApiError(`Invalid ${label} format`, 400);
  }
};

// Temporary fallback while Feature 1 Auth is skipped
export const resolveCompanyId = async (companyIdStr?: string): Promise<bigint> => {
  if (companyIdStr) return toBigIntId(companyIdStr, "Company ID");
  const company = await jobRepo.findFirstCompany();
  if (!company) throw createApiError("No Company found in DB. Run: npx tsx prisma/seed.ts", 404);
  return company.id;
};

export const fileToDataUrl = (file?: Express.Multer.File): string | undefined =>
  file ? `data:${file.mimetype};base64,${file.buffer.toString("base64")}` : undefined;

export const getCompanyJobsService = async (companyIdStr: string | undefined, query: JobListQuery) => {
  const companyId = await resolveCompanyId(companyIdStr);
  const [items, totalItems] = await Promise.all([
    jobRepo.findJobsByCompany(companyId, query),
    jobRepo.countJobsByCompany(companyId, query),
  ]);
  return { items, meta: buildPaginationMeta(totalItems, query.page, query.limit) };
};

export const getJobDetailService = async (companyIdStr: string | undefined, jobIdStr: string) => {
  const companyId = await resolveCompanyId(companyIdStr);
  const job = await jobRepo.findJobById(toBigIntId(jobIdStr, "Job ID"), companyId);
  if (!job) throw createApiError("Job posting not found", 404);
  return job;
};

export const createJobService = async (
  companyIdStr: string | undefined,
  payload: UpsertJobInput,
  file?: Express.Multer.File
) => {
  const companyId = await resolveCompanyId(companyIdStr);
  const bannerUrl = fileToDataUrl(file) ?? payload.bannerUrl;
  return jobRepo.createJobRecord(companyId, { ...payload, bannerUrl });
};

export const updateJobService = async (
  companyIdStr: string | undefined,
  jobIdStr: string,
  payload: UpsertJobInput,
  file?: Express.Multer.File
) => {
  const existing = await getJobDetailService(companyIdStr, jobIdStr);
  const bannerUrl = fileToDataUrl(file) ?? payload.bannerUrl ?? existing.bannerUrl ?? undefined;
  return jobRepo.updateJobRecord(existing.id, { ...payload, bannerUrl });
};

export const togglePublishJobService = async (companyIdStr: string | undefined, jobIdStr: string) => {
  const existing = await getJobDetailService(companyIdStr, jobIdStr);
  return jobRepo.updateJobRecord(existing.id, { isPublished: !existing.isPublished });
};

export const deleteJobService = async (companyIdStr: string | undefined, jobIdStr: string) => {
  const existing = await getJobDetailService(companyIdStr, jobIdStr);
  return jobRepo.deleteJobRecord(existing.id);
};