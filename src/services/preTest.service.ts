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

const getPendingTestApplication = async (userIdStr: string, jobId: bigint) => {
  const application = await preTestRepo.findExistingApplication(
    toBigIntId(userIdStr, "User ID"),
    jobId,
  );

  if (!application) {
    throw new ApiError(
      "Kamu harus mengirim lamaran terlebih dahulu sebelum mengerjakan pre-selection test.",
      400,
    );
  }

  if (application.status === "WITHDRAWN") {
    throw new ApiError("Lamaran sudah ditarik sehingga tes tidak dapat diakses.", 409);
  }

  if (application.status !== "PENDING_TEST") {
    if (application.testScore !== null) {
      throw new ApiError(
        "Kamu sudah menyelesaikan pre-selection test untuk lowongan ini.",
        409,
      );
    }

    throw new ApiError(
      "Pre-selection test tidak tersedia untuk status lamaran ini.",
      409,
    );
  }

  return application;
};

export const getApplicantPreTestService = async (
  userIdStr: string,
  jobIdStr: string,
) => {
  const jobId = toBigIntId(jobIdStr, "Job ID");
  await getPendingTestApplication(userIdStr, jobId);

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
  const application = await getPendingTestApplication(userId, jobId);

  const test = await preTestRepo.findPreTestByJobAdmin(jobId);
  if (!test || test.questions.length !== 25) {
    throw new ApiError("Pre-selection test is not available for this job", 404);
  }

  const questionById = new Map(
    test.questions.map((question) => [question.id.toString(), question]),
  );
  const seenQuestions = new Set<string>();
  const answers: { questionId: bigint; optionId: bigint }[] = [];

  for (const answer of payload.answers) {
    if (seenQuestions.has(answer.questionId)) {
      throw new ApiError("Setiap soal hanya boleh dijawab satu kali", 400);
    }

    const question = questionById.get(answer.questionId);
    const option = question?.options.find(
      (item) => item.id.toString() === answer.selectedOptionId,
    );

    if (!question || !option) {
      throw new ApiError("Jawaban pre-selection test tidak valid", 400);
    }

    seenQuestions.add(answer.questionId);
    answers.push({ questionId: question.id, optionId: option.id });
  }

  if (seenQuestions.size !== test.questions.length) {
    throw new ApiError("Semua soal pre-selection test wajib dijawab", 400);
  }

  const { correctCount, score } = calculatePreTestScore(test.questions, payload.answers);
  await preTestRepo.completePreTestApplication({
    applicationId: application.id,
    testScore: score,
    answers,
    historyNote: `Pre-selection test selesai dengan skor ${score}/100. Lamaran diteruskan ke perusahaan.`,
  });

  return {
    applicationId: application.id.toString(),
    status: "PENDING",
    totalQuestions: 25,
    correctCount,
    score,
    passingScore: test.passingScore,
    passed: score >= test.passingScore,
  };
};