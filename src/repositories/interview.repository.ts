// [BE] src/repositories/interview.repository.ts
import { Prisma } from "../generated/prisma/client.js";
import { prisma } from "../lib/prisma.js";
import {
  InterviewListQuery,
  UpdateInterviewInput,
} from "../validators/interview.validator.js";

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
  items: {
    applicationId: bigint;
    scheduledAt: Date;
    locationOrLink: string;
    notes?: string;
  }[],
) =>
  prisma.$transaction(async (tx) => {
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
