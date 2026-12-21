// [BE] prisma/seed.ts
import "dotenv/config";
import argon2 from "argon2";
import { prisma } from "../src/lib/prisma.js";
import {
  buildApplicationSeedData,
  get25QuestionsSeedData,
  getAdminSeedData,
  getApplicantsSeedData,
  getCompanySeedData,
  getJobsSeedData,
} from "./seed.data.js";

const cleanFeature2Tables = async () => {
  await prisma.interviewSchedule.deleteMany();
  await prisma.preTestAnswer.deleteMany();
  await prisma.jobApplication.deleteMany();
  await prisma.pretestOption.deleteMany();
  await prisma.preTestQuestion.deleteMany();
  await prisma.preSelectionTest.deleteMany();
  await prisma.jobPosting.deleteMany();
  await prisma.company.deleteMany();
  await prisma.userProfile.deleteMany();
  await prisma.userToken.deleteMany();
  await prisma.user.deleteMany();
};

const seedAdminAndCompany = async (hashedPassword: string) => {
  const admin = await prisma.user.create({ data: getAdminSeedData(hashedPassword) });
  return prisma.company.create({ data: getCompanySeedData(admin.id) });
};

const seedApplicants = async (hashedPassword: string) => {
  const items = getApplicantsSeedData(hashedPassword);
  const created = [];
  for (const item of items) {
    const user = await prisma.user.create({
      data: { ...item.user, userProfile: { create: item.profile } },
    });
    created.push({ id: user.id, isPriority: item.isPriority });
  }
  return created;
};

const attach25Questions = async (jobPostingId: bigint) => {
  const test = await prisma.preSelectionTest.create({
    data: { jobPostingId, passingScore: 70 },
  });
  for (const q of get25QuestionsSeedData()) {
    await prisma.preTestQuestion.create({
      data: { testId: test.id, questionText: q.questionText, options: { create: q.options } },
    });
  }
};

const seedJobsAndTests = async (companyId: bigint) => {
  const jobs = [];
  for (const jobData of getJobsSeedData(companyId)) {
    const job = await prisma.jobPosting.create({ data: jobData });
    if (job.hasPreSelectionTest) await attach25Questions(job.id);
    jobs.push(job);
  }
  return jobs;
};

const seedApplicationsAndInterviews = async (
  applicants: { id: bigint; isPriority: boolean }[],
  jobIds: bigint[]
) => {
  const apps = [];
  for (let i = 0; i < applicants.length; i++) {
    const app = await prisma.jobApplication.create({
      data: buildApplicationSeedData(
        applicants[i].id,
        jobIds[i % jobIds.length],
        applicants[i].isPriority,
        i
      ),
    });
    apps.push(app);
  }

  const interviewApps = apps.filter((a) => a.status === "INTERVIEW").slice(0, 3);
  const now = Date.now();
  const offsetsHours = [6, 18, 72];

  for (let i = 0; i < interviewApps.length; i++) {
    await prisma.interviewSchedule.create({
      data: {
        applicationId: interviewApps[i].id,
        scheduledAt: new Date(now + offsetsHours[i] * 3600 * 1000),
        locationOrLink: `https://meet.google.com/techcorp-room-${i + 1}`,
        notes: "Technical & Culture Fit Interview",
        isSent: i === 1,
      },
    });
  }
};

const runSeed = async () => {
  const hashedPassword = await argon2.hash("Password123!");
  await cleanFeature2Tables();
  const company = await seedAdminAndCompany(hashedPassword);
  const applicants = await seedApplicants(hashedPassword);
  const jobs = await seedJobsAndTests(company.id);
  await seedApplicationsAndInterviews(applicants, jobs.map((j) => j.id));
  console.log(
    "Seed completed: 1 Admin, 1 Company, 15 Applicants, 5 Jobs (2x25 Pre-Tests), 15 Applications, 3 Interviews."
  );
};

runSeed()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });