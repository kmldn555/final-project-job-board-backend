// [BE] src/repositories/interview.repository.ts
import { Prisma } from "../generated/prisma/client.js";
import { prisma } from "../lib/prisma.js";
import { ApiError } from "../utils/api-error.js";
import {
  InterviewListQuery,
  UpdateInterviewInput,
} from "../validators/interview.validator.js";

// Status lamaran yang boleh dijadwalkan interview oleh perusahaan.
const INTERVIEW_ELIGIBLE_STATUSES = ["PENDING", "PROCESSED", "INTERVIEW"];

const INTERVIEW_INCLUDE = {
  application: {
    include: {
      user: {
        select: { id: true, fullName: true, email: true, profilePic: true },
      },
      jobPosting: {
        select: { id: true, jobTitle: true, city: true, category: true },
      },
    },
  },
} as const;

export const buildInterviewWhere = (
  companyId: bigint,
  query: InterviewListQuery,
): Prisma.InterviewScheduleWhereInput => ({
  deletedAt: null,
  application: {
    jobPosting: {
      companyId,
      deletedAt: null,
      ...(query.jobId && { id: BigInt(query.jobId) }),
    },
    ...(query.search && {
      user: { fullName: { contains: query.search, mode: "insensitive" } },
    }),
  },
  ...((query.dateFrom || query.dateTo) && {
    scheduledAt: {
      ...(query.dateFrom && { gte: query.dateFrom }),
      ...(query.dateTo && { lte: query.dateTo }),
    },
  }),
});

export const findCompanyInterviews = (
  companyId: bigint,
  query: InterviewListQuery,
) =>
  prisma.interviewSchedule.findMany({
    where: buildInterviewWhere(companyId, query),
    skip: (query.page - 1) * query.limit,
    take: query.limit,
    orderBy: { scheduledAt: query.sortOrder },
    include: INTERVIEW_INCLUDE,
  });

export const countCompanyInterviews = (
  companyId: bigint,
  query: InterviewListQuery,
) =>
  prisma.interviewSchedule.count({
    where: buildInterviewWhere(companyId, query),
  });

export const findEligibleCompanyCandidates = (companyId: bigint) =>
  prisma.jobApplication.findMany({
    where: {
      jobPosting: { companyId, deletedAt: null },
      status: { in: ["PENDING", "PROCESSED", "INTERVIEW"] },
    },
    orderBy: [{ isPriority: "desc" }, { createdAt: "asc" }],
    include: {
      user: {
        select: { id: true, fullName: true, email: true, profilePic: true },
      },
      jobPosting: { select: { id: true, jobTitle: true } },
    },
  });

export const createInterviewBatch = (
  companyId: bigint,
  items: {
    applicationId: bigint;
    scheduledAt: Date;
    locationOrLink: string;
    notes?: string;
  }[],
) =>
  prisma.$transaction(async (tx) => {
    // Pastikan seluruh lamaran milik perusahaan ini sebelum membuat jadwal.
    const applicationIds = items.map((item) => item.applicationId);
    const applications = await tx.jobApplication.findMany({
      where: {
        id: { in: applicationIds },
        jobPosting: { companyId, deletedAt: null },
      },
      select: { id: true, status: true },
    });

    if (applications.length !== applicationIds.length) {
      throw new ApiError(
        "Lamaran kandidat tidak ditemukan atau bukan milik perusahaan ini",
        404,
      );
    }

    const applicationById = new Map(
      applications.map((application) => [application.id, application]),
    );

    for (const item of items) {
      const application = applicationById.get(item.applicationId);
      if (
        !application ||
        !INTERVIEW_ELIGIBLE_STATUSES.includes(application.status)
      ) {
        throw new ApiError(
          "Status lamaran kandidat tidak dapat dijadwalkan interview",
          409,
        );
      }
    }

    const created = [];
    for (const item of items) {
      const record = await tx.interviewSchedule.create({
        data: item,
        include: INTERVIEW_INCLUDE,
      });
      await tx.jobApplication.update({
        where: { id: item.applicationId },
        data: { status: "INTERVIEW" },
      });
      created.push(record);
    }
    return created;
  });

export const findInterviewById = (id: bigint, companyId: bigint) =>
  prisma.interviewSchedule.findFirst({
    where: {
      id,
      deletedAt: null,
      application: { jobPosting: { companyId, deletedAt: null } },
    },
    include: INTERVIEW_INCLUDE,
  });

export const updateInterviewRecord = (id: bigint, data: UpdateInterviewInput) =>
  prisma.interviewSchedule.update({
    where: { id },
    data: { ...data, isSent: false },
    include: INTERVIEW_INCLUDE,
  });

export const softDeleteInterviewRecord = (id: bigint) =>
  prisma.interviewSchedule.update({
    where: { id },
    data: { deletedAt: new Date() },
  });

export const findUpcomingHMinusOneInterviews = () => {
  const now = new Date();
  const next24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  return prisma.interviewSchedule.findMany({
    where: {
      deletedAt: null,
      isSent: false,
      scheduledAt: { gte: now, lte: next24h },
    },
    include: {
      application: {
        include: {
          user: { select: { id: true, fullName: true, email: true } },
          jobPosting: {
            select: {
              id: true,
              jobTitle: true,
              company: {
                select: {
                  admin: { select: { id: true, fullName: true, email: true } },
                },
              },
            },
          },
        },
      },
    },
  });
};

export const markInterviewReminderSent = (id: bigint) =>
  prisma.interviewSchedule.update({ where: { id }, data: { isSent: true } });
