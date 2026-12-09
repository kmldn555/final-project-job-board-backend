// [BE] prisma/seed.ts
import { prisma } from "../src/lib/prisma.ts";
import {
  getAdminSeedData,
  getCompanySeedData,
  getApplicantsSeedData,
  getJobsSeedData,
  get25QuestionsWithOptions,
  buildApplicationSeedItem,
} from "./seed.data.ts";

const cleanDatabase = async () => {
  await prisma.interviewSchedule.deleteMany();
  await prisma.preTestAnswer.deleteMany();
  await prisma.jobApplication.deleteMany();
  await prisma.pretestOption.deleteMany();
  await prisma.preTestQuestion.deleteMany();
  await prisma.preSelectionTest.deleteMany();
  await prisma.saveJob.deleteMany();
  await prisma.jobPosting.deleteMany();
  await prisma.company.deleteMany();
  await prisma.userProfile.deleteMany();
  await prisma.user.deleteMany();
};

const seedAdminAndCompany = async () => {
  const admin = await prisma.user.create({ data: getAdminSeedData() });
  return prisma.company.create({ data: getCompanySeedData(admin.id) });
};

const seedApplicants = async () =>
  Promise.all(getApplicantsSeedData().map((data) => prisma.user.create({ data })));

const attachPreTestToJob = async (jobPostingId: bigint) =>
  prisma.preSelectionTest.create({
    data: {
      jobPostingId,
      passingScore: 70,
      questions: { create: get25QuestionsWithOptions() },
    },
  });

const seedJobsAndTests = async (companyId: bigint) => {
  const jobs = await Promise.all(
    getJobsSeedData(companyId).map((data) => prisma.jobPosting.create({ data }))
  );
  const testJobs = jobs.filter((job) => job.hasPreSelectionTest);
  await Promise.all(testJobs.map((job) => attachPreTestToJob(job.id)));
  return jobs;
};

const seedApplications = async (users: { id: bigint }[], jobs: { id: bigint }[]) =>
  Promise.all(
    users.map((user, idx) =>
      prisma.jobApplication.create({
        data: buildApplicationSeedItem(user.id, jobs[idx % jobs.length].id, idx),
      })
    )
  );

const runSeed = async () => {
  await cleanDatabase();
  const company = await seedAdminAndCompany();
  const applicants = await seedApplicants();
  const jobs = await seedJobsAndTests(company.id);
  await seedApplications(applicants, jobs);
};

runSeed()
  .catch(() => process.exit(1))
  .finally(async () => {
    await prisma.$disconnect();
  });