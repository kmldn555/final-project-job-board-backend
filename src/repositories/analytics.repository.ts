// [BE] src/repositories/analytics.repository.ts
import { prisma } from "../lib/prisma.js";

export const findCompanyJobsForAnalytics = (companyId: bigint) =>
  prisma.jobPosting.findMany({
    where: { companyId, deletedAt: null },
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

export const findCompanyApplicationsForAnalytics = (companyId: bigint) =>
  prisma.jobApplication.findMany({
    where: { jobPosting: { companyId, deletedAt: null } },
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

export const countCompanyInterviewsForAnalytics = (companyId: bigint) =>
  prisma.interviewSchedule.count({
    where: {
      deletedAt: null,
      application: { jobPosting: { companyId, deletedAt: null } },
    },
  });