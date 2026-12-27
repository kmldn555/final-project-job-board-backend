// [BE] src/services/interview.service.ts
import { ApiError } from "../utils/api-error.js";
import { buildPaginationMeta } from "../utils/response.util.js";
import {
  sendInterviewInvitationEmail,
  sendInterviewReminderEmail,
} from "../utils/interview-mail.util.js";
import {
  CreateBatchInterviewsInput,
  InterviewListQuery,
  UpdateInterviewInput,
} from "../validators/interview.validator.js";
import { findCompanyByAdminId } from "../repositories/job.repository.js";
import * as interviewRepo from "../repositories/interview.repository.js";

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

const serializeInterview = (
  item: Awaited<ReturnType<typeof interviewRepo.findCompanyInterviews>>[number]
) => ({
  ...item,
  id: item.id.toString(),
  applicationId: item.applicationId.toString(),
  application: {
    ...item.application,
    id: item.application.id.toString(),
    userId: item.application.userId.toString(),
    jobPostingId: item.application.jobPostingId.toString(),
    user: { ...item.application.user, id: item.application.user.id.toString() },
    jobPosting: { ...item.application.jobPosting, id: item.application.jobPosting.id.toString() },
  },
});

export const getCompanyInterviewsService = async (userId: string, query: InterviewListQuery) => {
  const companyId = await resolveCompanyId(userId);
  const [rows, totalItems] = await Promise.all([
    interviewRepo.findCompanyInterviews(companyId, query),
    interviewRepo.countCompanyInterviews(companyId, query),
  ]);
  return {
    items: rows.map(serializeInterview),
    meta: buildPaginationMeta(totalItems, query.page, query.limit),
  };
};

export const getEligibleCandidatesService = async (userId: string) => {
  const companyId = await resolveCompanyId(userId);
  const rows = await interviewRepo.findEligibleCompanyCandidates(companyId);
  return rows.map((c) => ({
    id: c.id.toString(),
    status: c.status,
    user: { ...c.user, id: c.user.id.toString() },
    jobPosting: { ...c.jobPosting, id: c.jobPosting.id.toString() },
  }));
};

export const createBatchInterviewsService = async (
  userId: string,
  payload: CreateBatchInterviewsInput
) => {
  const companyId = await resolveCompanyId(userId);
  const mapped = payload.items.map((item) => ({
    applicationId: toBigIntId(item.applicationId, "Application ID"),
    scheduledAt: item.scheduledAt,
    locationOrLink: item.locationOrLink,
    notes: item.notes,
  }));

  const uniqueApplicationIds = new Set(
    mapped.map((item) => item.applicationId.toString()),
  );
  if (uniqueApplicationIds.size !== mapped.length) {
    throw new ApiError(
      "Setiap kandidat hanya boleh dijadwalkan satu kali dalam satu batch",
      400,
    );
  }

  const created = await interviewRepo.createInterviewBatch(companyId, mapped);
  await Promise.all(
    created.map((rec) =>
      sendInterviewInvitationEmail(
        rec.application.user.email,
        rec.application.user.fullName || rec.application.user.email,
        rec.application.jobPosting.jobTitle,
        rec.scheduledAt,
        rec.locationOrLink,
        rec.notes
      )
    )
  );
  return created.map(serializeInterview);
};

export const updateInterviewService = async (
  userId: string,
  interviewIdStr: string,
  payload: UpdateInterviewInput
) => {
  const companyId = await resolveCompanyId(userId);
  const existing = await interviewRepo.findInterviewById(toBigIntId(interviewIdStr), companyId);
  if (!existing) throw new ApiError("Interview schedule not found", 404);
  const updated = await interviewRepo.updateInterviewRecord(existing.id, payload);
  await sendInterviewInvitationEmail(
    updated.application.user.email,
    updated.application.user.fullName || updated.application.user.email,
    updated.application.jobPosting.jobTitle,
    updated.scheduledAt,
    updated.locationOrLink,
    updated.notes
  );
  return serializeInterview(updated);
};

export const deleteInterviewService = async (userId: string, interviewIdStr: string) => {
  const companyId = await resolveCompanyId(userId);
  const existing = await interviewRepo.findInterviewById(toBigIntId(interviewIdStr), companyId);
  if (!existing) throw new ApiError("Interview schedule not found", 404);
  await interviewRepo.softDeleteInterviewRecord(existing.id);
};

export const runHMinusOneRemindersService = async () => {
  const upcoming = await interviewRepo.findUpcomingHMinusOneInterviews();
  await Promise.all(
    upcoming.map(async (rec) => {
      const { user, jobPosting } = rec.application;
      const admin = jobPosting.company?.admin;
      await sendInterviewReminderEmail(
        user.email,
        user.fullName || user.email,
        jobPosting.jobTitle,
        rec.scheduledAt,
        rec.locationOrLink
      );
      if (admin?.email) {
        await sendInterviewReminderEmail(
          admin.email,
          admin.fullName || "Company Admin",
          jobPosting.jobTitle,
          rec.scheduledAt,
          rec.locationOrLink
        );
      }
      await interviewRepo.markInterviewReminderSent(rec.id);
    })
  );
  return { processedCount: upcoming.length };
};