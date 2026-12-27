import { Prisma } from "../generated/prisma/client.js";
import { prisma } from "../lib/prisma.js";
import type { MyApplicationsQuery } from "../validators/application.validator.js";

export const applicationJobSummarySelect = {
  id: true,
  jobTitle: true,
  category: true,
  city: true,
  province: true,
  employmentType: true,
  workMode: true,
  deadline: true,
  isPublished: true,
  deletedAt: true,
  hasPreSelectionTest: true,
  salaryMin: true,
  salaryMax: true,
  bannerUrl: true,
  tags: true,
  createdAt: true,
  company: {
    select: {
      id: true,
      name: true,
      slug: true,
      logo: true,
      industry: true,
      city: true,
    },
  },
  preSelectionTest: {
    select: {
      passingScore: true,
    },
  },
} satisfies Prisma.JobPostingSelect;

export type ApplicationJobSummary = Prisma.JobPostingGetPayload<{
  select: typeof applicationJobSummarySelect;
}>;

const myApplicationListInclude = {
  jobPosting: { select: applicationJobSummarySelect },
} satisfies Prisma.JobApplicationInclude;

export type MyApplicationListRow = Prisma.JobApplicationGetPayload<{
  include: typeof myApplicationListInclude;
}>;

const myApplicationDetailInclude = {
  jobPosting: { select: applicationJobSummarySelect },
  interviews: {
    where: { deletedAt: null },
    orderBy: [{ scheduledAt: "asc" }, { id: "asc" }],
    select: {
      id: true,
      scheduledAt: true,
      locationOrLink: true,
      notes: true,
      createdAt: true,
    },
  },
  statusHistory: {
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: {
      id: true,
      status: true,
      note: true,
      createdAt: true,
    },
  },
} satisfies Prisma.JobApplicationInclude;

export type MyApplicationDetailRow = Prisma.JobApplicationGetPayload<{
  include: typeof myApplicationDetailInclude;
}>;

export const findJobForApplication = (jobId: bigint) =>
  prisma.jobPosting.findFirst({
    where: {
      id: jobId,
      deletedAt: null,
      isPublished: true,
      company: { deletedAt: null },
    },
    select: {
      id: true,
      jobTitle: true,
      deadline: true,
      hasPreSelectionTest: true,
      preSelectionTest: { select: { id: true, passingScore: true } },
    },
  });

export const findApplicationByUserAndJob = (userId: bigint, jobId: bigint) =>
  prisma.jobApplication.findUnique({
    where: { userId_jobPostingId: { userId, jobPostingId: jobId } },
    select: { id: true, status: true },
  });

export const findActivePriorityReviewSubscription = (
  userId: bigint,
  now = new Date(),
) =>
  prisma.subscription.findFirst({
    where: {
      userId,
      status: "ACTIVE",
      plan: { priorityReview: true },
      AND: [
        { OR: [{ startDate: null }, { startDate: { lte: now } }] },
        { OR: [{ endDate: null }, { endDate: { gte: now } }] },
      ],
    },
    select: { id: true },
  });

export const createApplicationWithHistory = (data: {
  userId: bigint;
  jobPostingId: bigint;
  cvUrl: string;
  cvPublicId: string | null;
  cvFileName: string | null;
  expectedSalary: number;
  status: "PENDING_TEST" | "PENDING";
  isPriority: boolean;
  historyNote: string;
}) =>
  prisma.jobApplication.create({
    data: {
      userId: data.userId,
      jobPostingId: data.jobPostingId,
      cvUrl: data.cvUrl,
      cvPublicId: data.cvPublicId,
      cvFileName: data.cvFileName,
      expectedSalary: data.expectedSalary,
      status: data.status,
      isPriority: data.isPriority,
      statusHistory: {
        create: {
          status: data.status,
          note: data.historyNote,
        },
      },
    },
    include: myApplicationDetailInclude,
  });

const buildMyApplicationWhere = (
  userId: bigint,
  status: MyApplicationsQuery["status"],
): Prisma.JobApplicationWhereInput => ({
  userId,
  ...(status !== "all" && { status }),
});

const myApplicationOrderBy = (
  sort: MyApplicationsQuery["sort"],
): Prisma.JobApplicationOrderByWithRelationInput[] => {
  const direction = sort === "oldest" ? "asc" : "desc";

  return [{ createdAt: direction }, { id: direction }];
};

export const findMyApplications = (
  userId: bigint,
  query: MyApplicationsQuery,
  skip: number,
  take: number,
) =>
  prisma.jobApplication.findMany({
    where: buildMyApplicationWhere(userId, query.status),
    include: myApplicationListInclude,
    orderBy: myApplicationOrderBy(query.sort),
    skip,
    take,
  });

export const countMyApplications = (
  userId: bigint,
  status: MyApplicationsQuery["status"],
) =>
  prisma.jobApplication.count({
    where: buildMyApplicationWhere(userId, status),
  });

export const findMyApplicationById = (userId: bigint, applicationId: bigint) =>
  prisma.jobApplication.findFirst({
    where: { id: applicationId, userId },
    include: myApplicationDetailInclude,
  });

export const findMyApplicationSummaryByJob = (
  userId: bigint,
  jobId: bigint,
) =>
  prisma.jobApplication.findUnique({
    where: { userId_jobPostingId: { userId, jobPostingId: jobId } },
    select: {
      id: true,
      jobPostingId: true,
      status: true,
      testScore: true,
      createdAt: true,
    },
  });

export const withdrawApplicationWithHistory = (
  applicationId: bigint,
  historyNote: string,
) =>
  prisma.jobApplication.update({
    where: { id: applicationId },
    data: {
      status: "WITHDRAWN",
      rejectionReason: null,
      statusHistory: {
        create: {
          status: "WITHDRAWN",
          note: historyNote,
        },
      },
    },
    include: myApplicationDetailInclude,
  });
