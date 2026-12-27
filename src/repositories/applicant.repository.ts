import { prisma } from "../lib/prisma.js";
import { buildApplicantWhereClause } from "../utils/query.util.js";
import {
  ApplicantListQuery,
  UpdateApplicationStatusInput,
} from "../validators/applicant.validator.js";

const APPLICANT_USER_SELECT = {
  id: true,
  fullName: true,
  email: true,
  phone: true,
  profilePic: true,
  userProfile: {
    select: {
      userId: true,
      birthDate: true,
      gender: true,
      educationLevel: true,
      city: true,
      address: true,
    },
  },
} as const;

export const findApplicantsByJob = (
  jobPostingId: bigint,
  query: ApplicantListQuery,
) =>
  prisma.jobApplication.findMany({
    where: buildApplicantWhereClause(jobPostingId, query),
    skip: (query.page - 1) * query.limit,
    take: query.limit,
    orderBy: [{ isPriority: "desc" }, { createdAt: "asc" }],
    include: { user: { select: APPLICANT_USER_SELECT } },
  });

export const countApplicantsByJob = (
  jobPostingId: bigint,
  query: ApplicantListQuery,
) =>
  prisma.jobApplication.count({
    where: buildApplicantWhereClause(jobPostingId, query),
  });

export const findApplicationDetailById = (
  applicationId: bigint,
  companyId: bigint,
) =>
  prisma.jobApplication.findFirst({
    where: { id: applicationId, jobPosting: { companyId, deletedAt: null } },
    include: {
      user: { select: APPLICANT_USER_SELECT },
      testAnswers: {
        orderBy: { id: "asc" },
        include: {
          question: { select: { id: true, questionText: true } },
          option: { select: { id: true, option: true, isCorrect: true } },
        },
      },
    },
  });

export const updateApplicationStatusRecord = (
  applicationId: bigint,
  status: UpdateApplicationStatusInput["status"],
  rejectionReason?: string,
) =>
  prisma.$transaction(async (tx) => {
    const updated = await tx.jobApplication.update({
      where: { id: applicationId },
      data: {
        status,
        rejectionReason: status === "REJECTED" ? rejectionReason : null,
        statusHistory: {
          create: {
            status,
            note:
              status === "REJECTED"
                ? (rejectionReason ?? "Lamaran ditolak oleh perusahaan.")
                : `Status lamaran diperbarui menjadi ${status}.`,
          },
        },
      },
      include: { user: { select: APPLICANT_USER_SELECT } },
    });

    return updated;
  });
