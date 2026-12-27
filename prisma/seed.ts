// [BE] prisma/seed.ts
import argon2 from "argon2";
import { prisma } from "../src/lib/prisma.ts";
import {
  buildApplicationSeedItem,
  getApplicantsSeedData,
  get25QuestionsWithOptions,
  getDeveloperSeedData,
  getEmployersSeedData,
  type EmployerJobSeed,
  type EmployerSeed,
} from "./seed.data.ts";

const cleanDatabase = async () => {
  await prisma.companyReview.deleteMany();
  await prisma.interviewSchedule.deleteMany();
  await prisma.preTestAnswer.deleteMany();
  await prisma.applicationStatusHistory.deleteMany();
  await prisma.jobApplication.deleteMany();
  await prisma.pretestOption.deleteMany();
  await prisma.preTestQuestion.deleteMany();
  await prisma.preSelectionTest.deleteMany();
  await prisma.saveJob.deleteMany();
  await prisma.jobPosting.deleteMany();
  await prisma.company.deleteMany();
  await prisma.userProfile.deleteMany();
  await prisma.userToken.deleteMany();
  await prisma.user.deleteMany();
};

const seedAdmin = async (admin: EmployerSeed["admin"]) =>
  prisma.user.create({
    data: {
      fullName: admin.fullName,
      email: admin.email,
      password: await argon2.hash(admin.password),
      phone: admin.phone,
      role: "ADMIN",
      isEmailVerified: true,
    },
  });

const createJob = (companyId: bigint, job: EmployerJobSeed) =>
  prisma.jobPosting.create({ data: { ...job, companyId } });

const attachPreTestToJob = async (jobPostingId: bigint) =>
  prisma.preSelectionTest.create({
    data: {
      jobPostingId,
      passingScore: 70,
      questions: { create: get25QuestionsWithOptions() },
    },
  });

const seedJobs = async (companyId: bigint, jobs: EmployerJobSeed[]) => {
  const created = await Promise.all(
    jobs.map((job) => createJob(companyId, job)),
  );
  const testJobs = created.filter((job) => job.hasPreSelectionTest);

  await Promise.all(testJobs.map((job) => attachPreTestToJob(job.id)));

  return created;
};

const seedEmployer = async (employer: EmployerSeed) => {
  const admin = await seedAdmin(employer.admin);
  const company = await prisma.company.create({
    data: { ...employer.company, adminId: admin.id },
  });
  const jobs = await seedJobs(company.id, employer.jobs);

  return { company, jobs };
};

const seedApplicants = async () =>
  Promise.all(
    getApplicantsSeedData().map(async (data) =>
      prisma.user.create({
        data: { ...data, password: await argon2.hash(data.password) },
      }),
    ),
  );

const seedDeveloper = async () => {
  const developer = getDeveloperSeedData();

  return prisma.user.create({
    data: {
      fullName: developer.fullName,
      email: developer.email,
      password: await argon2.hash(developer.password),
      phone: developer.phone,
      role: "DEVELOPER",
      isEmailVerified: true,
    },
  });
};

const seedApplications = async (
  users: { id: bigint }[],
  jobs: { id: bigint }[],
) => {
  const applications = await Promise.all(
    users.map((user, idx) => {
      const data = buildApplicationSeedItem(
        user.id,
        jobs[idx % jobs.length].id,
        idx,
      );

      return prisma.jobApplication.create({
        data: {
          ...data,
          statusHistory: {
            create: {
              status: data.status,
              note: "Lamaran dibuat (data seed).",
            },
          },
        },
      });
    }),
  );

  // Sediakan 3 jadwal interview (H+6 jam, H+18 jam, H+72 jam) agar fitur
  // interview scheduling dan cron pengingat H-1 punya data demo.
  const interviewApplications = applications
    .filter((application) => application.status === "INTERVIEW")
    .slice(0, 3);
  const now = Date.now();
  const offsetsHours = [6, 18, 72];

  for (let index = 0; index < interviewApplications.length; index += 1) {
    await prisma.interviewSchedule.create({
      data: {
        applicationId: interviewApplications[index].id,
        scheduledAt: new Date(now + offsetsHours[index] * 3600 * 1000),
        locationOrLink: `https://meet.google.com/hirehub-room-${index + 1}`,
        notes: "Technical & Culture Fit Interview",
        isSent: index === 1,
      },
    });
  }

  return applications;
};

const runSeed = async () => {
  await cleanDatabase();

  const employers = await Promise.all(getEmployersSeedData().map(seedEmployer));
  const jobs = employers.flatMap((employer) => employer.jobs);
  const applicants = await seedApplicants();

  await seedDeveloper();
  await seedApplications(applicants, jobs);

  console.log(
    `Seed selesai: ${employers.length} perusahaan, ${jobs.length} lowongan, ${applicants.length} pelamar, 1 developer, 15 lamaran, 3 interview.`,
  );
};

runSeed()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
