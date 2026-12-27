// [BE] src/services/preTest.service.ts
import { ApiError } from "../utils/api-error.js";
import { SavePreTestInput, SubmitPreTestInput } from "../validators/preTest.validator.js";
import { getJobDetailService } from "./job.service.js";
import * as preTestRepo from "../repositories/preTest.repository.js";

const toBigIntId = (id: string, label = "ID"): bigint => {
  try {
    return BigInt(id);
  } catch {
    throw new ApiError(`Invalid ${label} format`, 400);
  }
};

const serializeAdminTest = (
  test: NonNullable<Awaited<ReturnType<typeof preTestRepo.findPreTestByJobAdmin>>>
) => ({
  id: test.id.toString(),
  jobPostingId: test.jobPostingId.toString(),
  passingScore: test.passingScore,
  durationMinutes: test.durationMinutes,
  isPublished: test.isPublished,
  questions: test.questions.map((q) => ({
    id: q.id.toString(),
    questionText: q.questionText,
    options: q.options.map((o) => ({
      id: o.id.toString(),
      option: o.option,
      isCorrect: o.isCorrect,
    })),
  })),
});

const serializePublicTest = (
  test: NonNullable<Awaited<ReturnType<typeof preTestRepo.findPreTestForApplicant>>>
) => ({
  id: test.id.toString(),
  jobPostingId: test.jobPostingId.toString(),
  passingScore: test.passingScore,
  durationMinutes: test.durationMinutes,
  jobPosting: test.jobPosting,
  questions: test.questions.map((q) => ({
    id: q.id.toString(),
    questionText: q.questionText,
    options: q.options.map((o) => ({ id: o.id.toString(), option: o.option })),
  })),
});

export const calculatePreTestScore = (
  questions: { id: bigint; options: { id: bigint; isCorrect: boolean }[] }[],
  answers: SubmitPreTestInput["answers"]
) => {
  const totalQuestions = questions.length;
  if (totalQuestions === 0) return { totalQuestions: 0, correctCount: 0, score: 0 };
  const answerMap = new Map(answers.map((a) => [a.questionId, a.selectedOptionId]));
  const correctCount = questions.reduce((acc, q) => {
    const correctOpt = q.options.find((o) => o.isCorrect);
    return correctOpt && answerMap.get(q.id.toString()) === correctOpt.id.toString()
      ? acc + 1
      : acc;
  }, 0);
  return { totalQuestions, correctCount, score: Math.round((correctCount / totalQuestions) * 100) };
};

export const getAdminPreTestService = async (userId: string, jobIdStr: string) => {
  const job = await getJobDetailService(userId, jobIdStr);
  const test = await preTestRepo.findPreTestByJobAdmin(BigInt(job.id));
  return { job, test: test ? serializeAdminTest(test) : null };
};

export const saveAdminPreTestService = async (
  userId: string,
  jobIdStr: string,
  payload: SavePreTestInput
) => {
  const job = await getJobDetailService(userId, jobIdStr);
  const saved = await preTestRepo.upsertPreTestQuestions(BigInt(job.id), payload);
  return saved ? serializeAdminTest(saved) : null;
};

export const deleteAdminPreTestService = async (userId: string, jobIdStr: string) => {
  const job = await getJobDetailService(userId, jobIdStr);
  const existing = await preTestRepo.findPreTestByJobAdmin(BigInt(job.id));
  if (!existing) throw new ApiError("Pre-selection test not found", 404);
  await preTestRepo.softDeletePreTestRecord(BigInt(job.id));
};

export const getApplicantPreTestService = async (jobIdStr: string) => {
  const jobId = toBigIntId(jobIdStr, "Job ID");
  const test = await preTestRepo.findPreTestForApplicant(jobId);
  if (!test || test.questions.length === 0) {
    throw new ApiError("Active pre-selection test not found for this job", 404);
  }
  return serializePublicTest(test);
};

export const submitApplicantPreTestService = async (
  userId: string,
  jobIdStr: string,
  payload: SubmitPreTestInput
) => {
  const jobId = toBigIntId(jobIdStr, "Job ID");
  const test = await preTestRepo.findPreTestByJobAdmin(jobId);
  if (!test || !test.isPublished || test.questions.length === 0) {
    throw new ApiError("Pre-selection test is not available for this job", 404);
  }
  const { totalQuestions, correctCount, score } = calculatePreTestScore(
    test.questions,
    payload.answers
  );
  const application = await preTestRepo.findExistingApplication(toBigIntId(userId, "User ID"), jobId);
  if (application) await preTestRepo.saveApplicantScore(application.id, score);
  return {
    totalQuestions,
    correctCount,
    score,
    passingScore: test.passingScore,
    passed: score >= test.passingScore,
  };
};