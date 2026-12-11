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

const serializeAdminTest = (test: NonNullable<Awaited<ReturnType<typeof preTestRepo.findPreTestByJobAdmin>>>) => ({
  id: test.id.toString(),
  jobPostingId: test.jobPostingId.toString(),
  passingScore: test.passingScore,
  questions: test.questions.map((q) => ({
    id: q.id.toString(),
    questionText: q.questionText,
    options: q.options.map((o) => ({ id: o.id.toString(), option: o.option, isCorrect: o.isCorrect })),
  })),
});

const serializePublicTest = (test: NonNullable<Awaited<ReturnType<typeof preTestRepo.findPreTestForApplicant>>>) => ({
  id: test.id.toString(),
  jobPostingId: test.jobPostingId.toString(),
  passingScore: test.passingScore,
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
  const answerMap = new Map(answers.map((a) => [a.questionId, a.selectedOptionId]));
  const correctCount = questions.reduce((acc, q) => {
    const correctOpt = q.options.find((o) => o.isCorrect);
    return correctOpt && answerMap.get(q.id.toString()) === correctOpt.id.toString() ? acc + 1 : acc;
  }, 0);
  return { correctCount, score: Math.round((correctCount / 25) * 100) };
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
  const saved = await preTestRepo.upsertPreTestWith25Questions(
    BigInt(job.id),
    payload.passingScore,
    payload.questions
  );
  return saved ? serializeAdminTest(saved) : null;
};

export const getApplicantPreTestService = async (jobIdStr: string) => {
  const jobId = toBigIntId(jobIdStr, "Job ID");
  const test = await preTestRepo.findPreTestForApplicant(jobId);
  if (!test || test.questions.length !== 25) {
    throw new ApiError("Active 25-question pre-selection test not found for this job", 404);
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
  if (!test || test.questions.length !== 25) {
    throw new ApiError("Pre-selection test is not available for this job", 404);
  }
  const { correctCount, score } = calculatePreTestScore(test.questions, payload.answers);
  const application = await preTestRepo.findExistingApplication(toBigIntId(userId, "User ID"), jobId);
  if (application) await preTestRepo.saveApplicantScore(application.id, score);
  return {
    totalQuestions: 25,
    correctCount,
    score,
    passingScore: test.passingScore,
    passed: score >= test.passingScore,
  };
};