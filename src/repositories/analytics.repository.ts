import { prisma } from "../lib/prisma.js";

export const findJobsForAnalytics = (companyId?: bigint) =>
  prisma.jobPosting.findMany({
    where: {
      deletedAt: null,
      ...(companyId !== undefined && { companyId }),
    },
    select: {
      id: true,
      jobTitle: true,
      category: true,
      city: true,
      salaryMin: true,
      salaryMax: true,
      isPublished: true,
    },
  });

export const findApplicationsForAnalytics = (companyId?: bigint) =>
  prisma.jobApplication.findMany({
    where: {
      jobPosting: {
        deletedAt: null,
        ...(companyId !== undefined && { companyId }),
      },
    },
    select: {
      id: true,
      status: true,
      expectedSalary: true,
      testScore: true,
      jobPosting: {
        select: { id: true, jobTitle: true, category: true, city: true },
      },
      user: {
        select: {
          userProfile: {
            select: { birthDate: true, gender: true, city: true },
          },
        },
      },
    },
  });

export const countInterviewsForAnalytics = (companyId?: bigint) =>
  prisma.interviewSchedule.count({
    where: {
      deletedAt: null,
      application: {
        jobPosting: {
          deletedAt: null,
          ...(companyId !== undefined && { companyId }),
        },
      },
    },
  });
