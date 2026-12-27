// [BE] src/repositories/preTest.repository.ts
import { prisma } from "../lib/prisma.js";
import { SavePreTestInput } from "../validators/preTest.validator.js";

export const findPreTestByJobAdmin = (jobPostingId: bigint) =>
  prisma.preSelectionTest.findFirst({
    where: { jobPostingId, deletedAt: null },
    include: {
      questions: {
        orderBy: { id: "asc" },
        include: { options: { orderBy: { id: "asc" } } },
      },
    },
  });

export const findPreTestForApplicant = (jobPostingId: bigint) =>
  prisma.preSelectionTest.findFirst({
    where: { jobPostingId, isPublished: true, deletedAt: null },
    select: {
      id: true,
      jobPostingId: true,
      passingScore: true,
      durationMinutes: true,
      jobPosting: { select: { jobTitle: true, city: true, category: true } },
      questions: {
        orderBy: { id: "asc" },
        select: {
          id: true,
          questionText: true,
          options: {
            orderBy: { id: "asc" },
            select: { id: true, option: true },
          },
        },
      },
    },
  });

export const upsertPreTestQuestions = (
  jobPostingId: bigint,
  payload: SavePreTestInput
) =>
  prisma.$transaction(async (tx) => {
    const test = await tx.preSelectionTest.upsert({
      where: { jobPostingId },
      update: {
        passingScore: payload.passingScore,
        durationMinutes: payload.durationMinutes,
        isPublished: payload.isPublished,
        deletedAt: null, // Restores if previously soft-deleted
      },
      create: {
        jobPostingId,
        passingScore: payload.passingScore,
        durationMinutes: payload.durationMinutes,
        isPublished: payload.isPublished,
      },
    });

    await tx.preTestAnswer.deleteMany({ where: { question: { testId: test.id } } });
    await tx.pretestOption.deleteMany({ where: { question: { testId: test.id } } });
    await tx.preTestQuestion.deleteMany({ where: { testId: test.id } });

    for (const q of payload.questions) {
      await tx.preTestQuestion.create({
        data: { testId: test.id, questionText: q.questionText, options: { create: q.options } },
      });
    }

    await tx.jobPosting.update({
      where: { id: jobPostingId },
      data: { hasPreSelectionTest: payload.isPublished },
    });

    return tx.preSelectionTest.findUnique({
      where: { id: test.id },
      include: {
        questions: { orderBy: { id: "asc" }, include: { options: { orderBy: { id: "asc" } } } },
      },
    });
  });

export const softDeletePreTestRecord = (jobPostingId: bigint) =>
  prisma.$transaction(async (tx) => {
    await tx.preSelectionTest.update({
      where: { jobPostingId },
      data: { deletedAt: new Date(), isPublished: false },
    });
    await tx.jobPosting.update({
      where: { id: jobPostingId },
      data: { hasPreSelectionTest: false },
    });
  });

export const findExistingApplication = (userId: bigint, jobPostingId: bigint) =>
  prisma.jobApplication.findFirst({ where: { userId, jobPostingId } });

export const saveApplicantScore = (applicationId: bigint, testScore: number) =>
  prisma.jobApplication.update({
    where: { id: applicationId },
    data: { testScore },
  });