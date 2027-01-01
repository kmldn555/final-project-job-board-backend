import { ApiError } from "../utils/api-error.js";
import { findCompanyByAdminId } from "../repositories/job.repository.js";
import * as analyticsRepo from "../repositories/analytics.repository.js";

type JobRow = Awaited<ReturnType<typeof analyticsRepo.findJobsForAnalytics>>[number];
type AppRow = Awaited<ReturnType<typeof analyticsRepo.findApplicationsForAnalytics>>[number];

const STAGE_ORDER = ["PENDING", "PROCESSED", "INTERVIEW", "ACCEPTED", "REJECTED"] as const;
const STAGE_LABELS: Record<string, string> = {
  PENDING: "Pending",
  PROCESSED: "In Progress",
  INTERVIEW: "Interview",
  ACCEPTED: "Accepted",
  REJECTED: "Rejected",
};

const toMillion = (val: number) => Math.round((val / 1_000_000) * 10) / 10;

const avgOf = (nums: number[]) =>
  nums.length ? nums.reduce((sum, n) => sum + n, 0) / nums.length : 0;

const getAge = (birthDate?: Date | null): number | null => {
  if (!birthDate) return null;
  return Math.floor((Date.now() - birthDate.getTime()) / (365.25 * 24 * 60 * 60 * 1000));
};

const getOfferedMidpoint = (job: JobRow): number | null => {
  if (job.salaryMin != null && job.salaryMax != null) return (job.salaryMin + job.salaryMax) / 2;
  return job.salaryMin ?? job.salaryMax ?? null;
};

const buildDemographics = (apps: AppRow[]) => {
  const genderMap = { MALE: 0, FEMALE: 0 };
  const ageBuckets: Record<string, number> = { "<20": 0, "20-25": 0, "26-30": 0, "31-35": 0, ">35": 0 };
  const cityCounts = new Map<string, number>();

  for (const app of apps) {
    const profile = app.user.userProfile;
    if (profile?.gender === "MALE" || profile?.gender === "FEMALE") genderMap[profile.gender] += 1;
    const age = getAge(profile?.birthDate);
    if (age !== null) {
      if (age < 20) ageBuckets["<20"] += 1;
      else if (age <= 25) ageBuckets["20-25"] += 1;
      else if (age <= 30) ageBuckets["26-30"] += 1;
      else if (age <= 35) ageBuckets["31-35"] += 1;
      else ageBuckets[">35"] += 1;
    }
    if (profile?.city) cityCounts.set(profile.city, (cityCounts.get(profile.city) ?? 0) + 1);
  }

  return {
    genderBreakdown: [
      { gender: "MALE", label: "Male", count: genderMap.MALE },
      { gender: "FEMALE", label: "Female", count: genderMap.FEMALE },
    ],
    ageGroups: Object.entries(ageBuckets).map(([range, count]) => ({ range, count })),
    topCities: [...cityCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([city, count]) => ({ city, count })),
  };
};

const buildSalaryGroup = (jobs: JobRow[], apps: AppRow[], key: "category" | "city") => {
  const labels = new Set<string>([
    ...jobs.map((j) => j[key]).filter(Boolean),
    ...apps.map((a) => a.jobPosting[key]).filter(Boolean),
  ]);

  return [...labels].slice(0, 8).map((label) => {
    const expectedList = apps
      .filter((a) => a.jobPosting[key] === label && a.expectedSalary > 0)
      .map((a) => a.expectedSalary);
    const offeredList = jobs
      .filter((j) => j[key] === label)
      .map(getOfferedMidpoint)
      .filter((v): v is number => v !== null);

    return {
      label,
      expected: toMillion(avgOf(expectedList)),
      offered: toMillion(avgOf(offeredList)),
    };
  });
};

const buildApplicantInterests = (apps: AppRow[]) => {
  const counts = new Map<string, number>();
  for (const app of apps) {
    const cat = app.jobPosting.category;
    counts.set(cat, (counts.get(cat) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([category, applicants]) => ({ category, applicants }));
};

const buildOtherMetrics = (jobs: JobRow[], apps: AppRow[], totalInterviews: number) => {
  const funnel = STAGE_ORDER.map((status) => ({
    stage: STAGE_LABELS[status],
    total: apps.filter((a) => a.status === status).length,
  }));
  const scores = apps.map((a) => a.testScore).filter((s): s is number => s != null);
  const acceptedCount = apps.filter((a) => a.status === "ACCEPTED").length;

  return {
    funnel,
    summary: {
      totalJobs: jobs.length,
      totalActiveJobs: jobs.filter((j) => j.isPublished).length,
      totalApplicants: apps.length,
      totalInterviews,
      avgTestScore: Math.round(avgOf(scores)),
      acceptanceRate: apps.length ? Math.round((acceptedCount / apps.length) * 100) : 0,
    },
  };
};

// Shared report builder: pass companyId for Admin, omit for Developer (platform-wide)
const buildAnalyticsReport = async (companyId?: bigint) => {
  const [jobs, apps, totalInterviews] = await Promise.all([
    analyticsRepo.findJobsForAnalytics(companyId),
    analyticsRepo.findApplicationsForAnalytics(companyId),
    analyticsRepo.countInterviewsForAnalytics(companyId),
  ]);

  return {
    demographics: buildDemographics(apps),
    salaryTrends: {
      byCategory: buildSalaryGroup(jobs, apps, "category"),
      byCity: buildSalaryGroup(jobs, apps, "city"),
    },
    applicantInterests: buildApplicantInterests(apps),
    otherMetrics: buildOtherMetrics(jobs, apps, totalInterviews),
  };
};

export const getWebsiteAnalyticsService = async (userId: string) => {
  const company = await findCompanyByAdminId(BigInt(userId));
  if (!company) throw new ApiError("Company profile not found for this admin", 404);
  return buildAnalyticsReport(company.id);
};

export const getDeveloperAnalyticsService = async () => buildAnalyticsReport(undefined);
