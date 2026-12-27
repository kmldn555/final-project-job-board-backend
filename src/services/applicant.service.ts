// [BE] src/services/applicant.service.ts
import { ApiError } from "../utils/api-error.js";
import { buildPaginationMeta } from "../utils/response.util.js";
import { resolveCvUrl } from "../lib/cloudinary.js";
import { ApplicantListQuery, UpdateApplicationStatusInput } from "../validators/applicant.validator.js";
import { getJobDetailService } from "./job.service.js";
import { findCompanyByAdminId } from "../repositories/job.repository.js";
import * as applicantRepo from "../repositories/applicant.repository.js";

const toBigIntId = (id: string, label = "ID"): bigint => {
  try {
    return BigInt(id);
  } catch {
    throw new ApiError(`Invalid ${label} format`, 400);
  }
};

const resolveCompanyId = async (userId: string): Promise<bigint> => {
  const company = await findCompanyByAdminId(toBigIntId(userId, "User ID"));
  if (!company) throw new ApiError("Company profile not found for this admin", 404);
  return company.id;
};

const serializeApplicant = (
  app: Awaited<ReturnType<typeof applicantRepo.findApplicantsByJob>>[number]
) => {
  const profile = app.user?.userProfile;
  const { cvPublicId, ...rest } = app;

  return {
    ...rest,
    id: app.id.toString(),
    userId: app.userId.toString(),
    jobPostingId: app.jobPostingId.toString(),
    cvUrl: resolveCvUrl(cvPublicId, app.cvUrl),
    user: {
      ...app.user,
      id: app.user.id.toString(),
      userProfile: profile
        ? {
            ...profile,
            userId: profile.userId.toString(),
          }
        : null,
    },
  };
};

const serializeApplicantDetail = (
  app: NonNullable<Awaited<ReturnType<typeof applicantRepo.findApplicationDetailById>>>
) => ({
  ...serializeApplicant(app),
  testAnswers: app.testAnswers.map((ans) => ({
    id: ans.id.toString(),
    question: { id: ans.question.id.toString(), questionText: ans.question.questionText },
    option: { id: ans.option.id.toString(), option: ans.option.option, isCorrect: ans.option.isCorrect },
  })),
});

export const getJobApplicantsService = async (
  userId: string,
  jobIdStr: string,
  query: ApplicantListQuery
) => {
  const job = await getJobDetailService(userId, jobIdStr);
  const jobId = BigInt(job.id);
  const [rows, totalItems] = await Promise.all([
    applicantRepo.findApplicantsByJob(jobId, query),
    applicantRepo.countApplicantsByJob(jobId, query),
  ]);
  return {
    items: rows.map(serializeApplicant),
    meta: buildPaginationMeta(totalItems, query.page, query.limit),
  };
};

export const getApplicationDetailService = async (userId: string, applicationIdStr: string) => {
  const companyId = await resolveCompanyId(userId);
  const appId = toBigIntId(applicationIdStr, "Application ID");
  const detail = await applicantRepo.findApplicationDetailById(appId, companyId);
  if (!detail) throw new ApiError("Applicant record not found", 404);
  return serializeApplicantDetail(detail);
};

export const updateApplicationStatusService = async (
  userId: string,
  applicationIdStr: string,
  payload: UpdateApplicationStatusInput
) => {
  const existing = await getApplicationDetailService(userId, applicationIdStr);

  if (existing.status === "PENDING_TEST") {
    throw new ApiError(
      "Pelamar belum menyelesaikan pre-selection test untuk lamaran ini.",
      409,
    );
  }

  if (existing.status === "WITHDRAWN") {
    throw new ApiError(
      "Lamaran sudah ditarik oleh kandidat dan tidak dapat diproses.",
      409,
    );
  }

  const updated = await applicantRepo.updateApplicationStatusRecord(
    BigInt(existing.id),
    payload.status,
    payload.rejectionReason
  );
  return serializeApplicant(updated);
};