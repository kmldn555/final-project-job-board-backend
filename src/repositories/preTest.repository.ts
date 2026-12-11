// [BE] src/repositories/preTest.repository.ts
import { prisma } from "../lib/prisma.js";
import { PreTestQuestionInput } from "../validators/preTest.validator.js";

export const findPreTestByJobAdmin = (jobPostingId: bigint) =>
  prisma.preSelectionTest.findUnique({
    where: { jobPostingId },
    include: {
      questions: {
        orderBy: { id: "asc" },
        include: { options: { orderBy: { id: "asc" } } },
      },
    },
  });

export const findPreTestForApplicant = (jobPostingId: bigint) =>
  prisma.preSelectionTest.findUnique({
    where: { jobPostingId },
    select: {
      id: true,
      jobPostingId: true,
      passingScore: true,
      jobPosting: { select: { jobTitle: true, city: true, category: true } },
      questions: {
        orderBy: { id: "asc" },
        select: {
          id: true,
          questionText: true,
          options: {
            orderBy: { id: "asc" },
            select: { id: true, option: true }, // isCorrect intentionally omitted
          },
        },
      },
    },
  });

export const upsertPreTestWith25Questions = (
  jobPostingId: bigint,
  passingScore: number,
  questions: PreTestQuestionInput[]
) =>
  prisma.$transaction(async (tx) => {
    const test = await tx.preSelectionTest.upsert({
      where: { jobPostingId },
      update: { passingScore },
      create: { jobPostingId, passingScore },
    });

    // Delete in reverse foreign-key order: answers -> options -> questions
    await tx.preTestAnswer.deleteMany({ where: { question: { testId: test.id } } });
    await tx.pretestOption.deleteMany({ where: { question: { testId: test.id } } });
    await tx.preTestQuestion.deleteMany({ where: { testId: test.id } });

    for (const q of questions) {
      await tx.preTestQuestion.create({
        data: {
          testId: test.id,
          questionText: q.questionText,
          options: { create: q.options },
        },
      });
    }

    await tx.jobPosting.update({
      where: { id: jobPostingId },
      data: { hasPreSelectionTest: true },
    });

    return tx.preSelectionTest.findUnique({
      where: { id: test.id },
      include: {
        questions: { orderBy: { id: "asc" }, include: { options: { orderBy: { id: "asc" } } } },
      },
    });
  });

export const findExistingApplication = (userId: bigint, jobPostingId: bigint) =>
  prisma.jobApplication.findFirst({ where: { userId, jobPostingId } });

export const saveApplicantScore = (applicationId: bigint, testScore: number) =>
  prisma.jobApplication.update({
    where: { id: applicationId },
    data: { testScore },
  });