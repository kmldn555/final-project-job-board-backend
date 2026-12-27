import { prisma } from "../../lib/prisma.js";
import { ApiError } from "../../utils/api-error.js";
import { issueCertificateService } from "../certificates/certificates.service.js";
import type {
  SaveAssessmentAnswerBody,
  SaveAssessmentAnswerParams,
  SubmitAssessmentAttemptParams,
  UserAssessmentHistoryQueryParams,
  UserAssessmentQueryParams,
} from "./skill.assessment.validator.js";
import { calculateAssessmentResult } from "./utils/skill.assessment.result.js";

export const getUserAssessmentsService = async (
  query: UserAssessmentQueryParams,
) => {
  const { page, take, search, skillName } = query;

  // Filter dasar: hanya assessment yang sudah published dan belum dihapus.
  const where = {
    status: "PUBLISHED" as const,
    deletedAt: null,
    ...(skillName && {
      skillName,
    }),
    ...(search && {
      OR: [
        {
          title: {
            contains: search,
            mode: "insensitive" as const,
          },
        },
        {
          skillName: {
            contains: search,
            mode: "insensitive" as const,
          },
        },
      ],
    }),
  };

  const availableAssessmentsWhere = {
    status: "PUBLISHED" as const,
    deletedAt: null,
  };

  const skip = (page - 1) * take;

  const [assessments, totalItems, skills] = await Promise.all([
    prisma.assessment.findMany({
      where,
      select: {
        id: true,
        title: true,
        skillName: true,
        badgeIconUrl: true,
      },
      orderBy: {
        createdAt: "desc",
      },
      skip,
      take,
    }),

    prisma.assessment.count({
      where,
    }),

    prisma.assessment.findMany({
      where: availableAssessmentsWhere,
      select: {
        skillName: true,
      },
      distinct: ["skillName"],
      orderBy: {
        skillName: "asc",
      },
    }),
  ]);

  return {
    assessments: assessments.map((assessment) => ({
      ...assessment,
      id: assessment.id.toString(),
    })),

    skills: skills.map((skill) => skill.skillName),

    pagination: {
      page,
      take,
      totalItems,
      totalPages: Math.ceil(totalItems / take),
    },
  };
};

// User Assessment Detail
export const getUserAssessmentDetailService = async (id: string) => {
  const assessment = await prisma.assessment.findFirst({
    where: {
      id: BigInt(id),
      status: "PUBLISHED",
      deletedAt: null,
    },
    select: {
      id: true,
      title: true,
      skillName: true,
      description: true,
      badgeIconUrl: true,
    },
  });

  if (!assessment) {
    throw new ApiError("Assessment not found", 404);
  }

  return {
    ...assessment,
    id: assessment.id.toString(),
  };
};

// Finalize Assessment Attempt
export const finalizeAssessmentAttempt = async (attemptId: string) => {
  return prisma.$transaction(async (tx) => {
    // 1. Ambil attempt beserta jawaban user.
    const attempt = await tx.assessmentAttempt.findUnique({
      where: {
        id: BigInt(attemptId),
      },
      select: {
        id: true,
        status: true,
        expiresAt: true,
        assessmentAnswers: {
          select: {
            selectedOption: {
              select: {
                isCorrect: true,
              },
            },
          },
        },
      },
    });

    if (!attempt) {
      throw new ApiError("Assessment attempt not found", 404);
    }

    // 2. Pastikan attempt belum pernah diselesaikan.
    if (attempt.status !== "IN_PROGRESS") {
      return null;
    }

    // 3. Hitung hasil assessment.
    const result = calculateAssessmentResult(attempt.assessmentAnswers);

    // 4. Tentukan waktu submit.
    const submittedAt = new Date();

    // 5. Update hanya jika status masih IN_PROGRESS.
    const updatedAttempt = await tx.assessmentAttempt.updateMany({
      where: {
        id: attempt.id,
        status: "IN_PROGRESS",
      },
      data: {
        status: "SUBMITTED",
        submittedAt,
        score: result.score,
        isPassed: result.isPassed,
      },
    });

    // 6. Jika tidak ada record yang diubah, berarti sudah diproses.
    if (updatedAttempt.count === 0) {
      return null;
    }

    // 7. Terbitkan sertifikat jika user lulus.
    const certificate = result.isPassed
      ? await issueCertificateService(tx, attempt.id)
      : null;

    // 8. Kembalikan hasil assessment dan certificate.
    return {
      attemptId: attempt.id.toString(),
      ...result,
      passDate: submittedAt,
      certificate,
    };
  });
};

// Start/Resume User Assessment
export const startUserAssessmentService = async (
  assessmentId: string,
  userId: string,
) => {
  const assessmentIdBigInt = BigInt(assessmentId);
  const userIdBigInt = BigInt(userId);

  // valisdasi assessment tersedia dan sudah published.
  const assessment = await prisma.assessment.findFirst({
    where: {
      id: assessmentIdBigInt,
      status: "PUBLISHED",
      deletedAt: null,
    },
    select: {
      id: true,
    },
  });

  if (!assessment) {
    throw new ApiError("Assessment not found", 404);
  }

  const now = new Date();

  // validasi apakah ada attempt dengan status IN_PROGRESS.
  const activeAttempt = await prisma.assessmentAttempt.findFirst({
    where: {
      userId: userIdBigInt,
      status: "IN_PROGRESS",
    },
    select: {
      id: true,
      assessmentId: true,
      subscriptionId: true,
      startedAt: true,
      expiresAt: true,
    },
  });

  if (activeAttempt) {
    // Attempt masih berlaku.
    if (activeAttempt.expiresAt > now) {
      // Assessment berbeda.
      if (activeAttempt.assessmentId !== assessmentIdBigInt) {
        throw new ApiError(
          "Kamu sedang aktif mengerjakan Skill Assessment. Selesaikan terlebih dahulu sebelum memulai assessment lain.",
          409,
        );
      }

      // Assessment sama, lanjutkan attempt.
      return {
        action: "RESUME" as const,
        assessment: {
          id: assessment.id.toString(),
        },
        attempt: {
          id: activeAttempt.id.toString(),
          startedAt: activeAttempt.startedAt,
          expiresAt: activeAttempt.expiresAt,
        },
      };
    }

    // Attempt sudah kedaluwarsa, finalisasi.
    await finalizeAssessmentAttempt(activeAttempt.id.toString());
  }

  // Validasi user memiliki subscription aktif.
  const activeSubscription = await prisma.subscription.findFirst({
    where: {
      userId: userIdBigInt,
      status: "ACTIVE",
      startDate: {
        lte: now,
      },
      endDate: {
        gt: now,
      },
    },
    select: {
      id: true,
      plan: {
        select: {
          skillAssessmentLimitation: true,
        },
      },
    },
  });

  if (!activeSubscription) {
    throw new ApiError("Active subscription required", 403);
  }

  const skillAssessmentLimitation =
    activeSubscription.plan.skillAssessmentLimitation;

  // 1. Jika limit 0, berarti unlimited.
  if (skillAssessmentLimitation !== 0) {
    // 2. Hitung attempt yang sudah selesai pada subscription ini.
    const completedAttempts = await prisma.assessmentAttempt.count({
      where: {
        userId: userIdBigInt,
        subscriptionId: activeSubscription.id,
        status: "SUBMITTED",
      },
    });

    // 3. Pastikan quota masih tersedia.
    if (completedAttempts >= skillAssessmentLimitation) {
      throw new ApiError("Skill Assessment quota exceeded", 403);
    }
  }

  // Membuat attempt baru.
  const attempt = await prisma.assessmentAttempt.create({
    data: {
      userId: userIdBigInt,
      assessmentId: assessmentIdBigInt,
      subscriptionId: activeSubscription.id,
      startedAt: now,
      expiresAt: new Date(now.getTime() + 30 * 60 * 1000),
    },
  });

  return {
    action: "START" as const,
    assessment: {
      id: assessment.id.toString(),
    },
    attempt: {
      id: attempt.id.toString(),
      startedAt: attempt.startedAt,
      expiresAt: attempt.expiresAt,
    },
  };
};

// Get User Assessment Workspace
export const getUserAssessmentWorkspaceService = async (
  attemptId: string,
  userId: string,
) => {
  // 1. Cari attempt milik user yang sedang login.
  const attempt = await prisma.assessmentAttempt.findFirst({
    where: {
      id: BigInt(attemptId),
      userId: BigInt(userId),
    },
    select: {
      id: true,
      status: true,
      startedAt: true,
      expiresAt: true,

      // 2. Ambil data assessment dan questions.
      assessment: {
        select: {
          id: true,
          title: true,
          skillName: true,
          assessmentQuestions: {
            where: {
              deletedAt: null,
            },
            orderBy: {
              createdAt: "asc",
            },
            select: {
              id: true,
              questionText: true,

              // 3. Ambil options tanpa isCorrect.
              assessmentOptions: {
                where: {
                  deletedAt: null,
                },
                orderBy: {
                  label: "asc",
                },
                select: {
                  id: true,
                  label: true,
                  optionText: true,
                },
              },
            },
          },
        },
      },

      // 4. Ambil jawaban yang sudah tersimpan.
      assessmentAnswers: {
        select: {
          questionId: true,
          selectedOptionId: true,
        },
      },
    },
  });

  if (!attempt) {
    throw new ApiError("Assessment attempt not found", 404);
  }

  // 5. Pastikan attempt masih berlangsung.
  if (attempt.status !== "IN_PROGRESS") {
    throw new ApiError("Assessment attempt already submitted", 409);
  }

  // 6. Periksa apakah waktu pengerjaan sudah habis.
  if (attempt.expiresAt <= new Date()) {
    await finalizeAssessmentAttempt(attempt.id.toString());

    throw new ApiError("Assessment time has expired", 410);
  }

  // 7. Kembalikan data workspace.
  return {
    attempt: {
      id: attempt.id.toString(),
      startedAt: attempt.startedAt,
      expiresAt: attempt.expiresAt,
    },

    assessment: {
      id: attempt.assessment.id.toString(),
      title: attempt.assessment.title,
      skillName: attempt.assessment.skillName,

      questions: attempt.assessment.assessmentQuestions.map((question) => ({
        id: question.id.toString(),
        questionText: question.questionText,

        options: question.assessmentOptions.map((option) => ({
          id: option.id.toString(),
          label: option.label,
          optionText: option.optionText,
        })),
      })),
    },

    answers: attempt.assessmentAnswers.map((answer) => ({
      questionId: answer.questionId.toString(),
      selectedOptionId: answer.selectedOptionId.toString(),
    })),
  };
};

export const saveAssessmentAnswerService = async (
  params: SaveAssessmentAnswerParams,
  body: SaveAssessmentAnswerBody,
  userId: string,
) => {
  // 1. Cari attempt milik user yang sedang login
  const attempt = await prisma.assessmentAttempt.findFirst({
    where: {
      id: BigInt(params.attemptId),
      userId: BigInt(userId),
    },
    select: {
      id: true,
      assessmentId: true,
      status: true,
      expiresAt: true,
    },
  });

  if (!attempt) {
    throw new ApiError("Assessment attempt not found", 404);
  }

  // 2. Pastikan attempt masih berlangsung
  if (attempt.status !== "IN_PROGRESS") {
    throw new ApiError("Assessment attempt already submitted", 409);
  }

  // 3. Pastikan waktu pengerjaan belum habis
  if (attempt.expiresAt <= new Date()) {
    await finalizeAssessmentAttempt(attempt.id.toString());

    throw new ApiError("Assessment time has expired", 410);
  }

  // 4. Pastikan question berasal dari assessment yang sedang dikerjakan
  const question = await prisma.assessmentQuestion.findFirst({
    where: {
      id: BigInt(params.questionId),
      assessmentId: attempt.assessmentId,
      deletedAt: null,
    },
    select: { id: true },
  });

  if (!question) {
    throw new ApiError("Assessment question not found", 404);
  }

  // 5. Pastikan option berasal dari question tersebut
  const option = await prisma.assessmentOption.findFirst({
    where: {
      id: BigInt(body.selectedOptionId),
      questionId: question.id,
      deletedAt: null,
    },
    select: { id: true },
  });

  if (!option) {
    throw new ApiError("Assessment option not found", 404);
  }

  // 6. Simpan jawaban atau perbarui jawaban yang sudah ada
  const answer = await prisma.assessmentAnswer.upsert({
    where: {
      attemptId_questionId: {
        attemptId: attempt.id,
        questionId: question.id,
      },
    },
    create: {
      attemptId: attempt.id,
      questionId: question.id,
      selectedOptionId: option.id,
    },
    update: {
      selectedOptionId: option.id,
    },
    select: {
      id: true,
      questionId: true,
      selectedOptionId: true,
    },
  });

  return {
    id: answer.id.toString(),
    questionId: answer.questionId.toString(),
    selectedOptionId: answer.selectedOptionId.toString(),
  };
};

// Submit Assessment Attempt
export const submitAssessmentAttemptService = async (
  params: SubmitAssessmentAttemptParams,
  userId: string,
) => {
  // 1. Cari attempt milik user yang sedang login.
  const attempt = await prisma.assessmentAttempt.findFirst({
    where: {
      id: BigInt(params.attemptId),
      userId: BigInt(userId),
    },
    select: {
      id: true,
      status: true,
      expiresAt: true,
    },
  });

  if (!attempt) {
    throw new ApiError("Assessment attempt not found", 404);
  }

  // 2. Pastikan attempt masih berlangsung.
  if (attempt.status !== "IN_PROGRESS") {
    throw new ApiError("Assessment attempt already submitted", 409);
  }

  // 3. Finalisasi attempt dan hitung hasil assessment.
  const result = await finalizeAssessmentAttempt(attempt.id.toString());

  if (!result) {
    throw new ApiError("Assessment attempt already submitted", 409);
  }

  return result;
};

// Get User Assessment History
export const getUserAssessmentHistoryService = async (
  query: UserAssessmentHistoryQueryParams,
  userId: string,
) => {
  const { page, take, search, status } = query;

  // 1. Pastikan user memiliki subscription aktif.
  const now = new Date();

  const activeSubscription = await prisma.subscription.findFirst({
    where: {
      userId: BigInt(userId),
      status: "ACTIVE",
      startDate: {
        lte: now,
      },
      endDate: {
        gt: now,
      },
    },
    select: {
      id: true,
    },
  });

  if (!activeSubscription) {
    throw new ApiError("Active subscription required", 403);
  }

  // 2. Filter dasar berdasarkan user.
  const where = {
    userId: BigInt(userId),

    // Filter berdasarkan status.
    ...(status === "PASSED" && {
      status: "SUBMITTED" as const,
      isPassed: true,
    }),

    ...(status === "FAILED" && {
      status: "SUBMITTED" as const,
      isPassed: false,
    }),

    ...(status === "IN_PROGRESS" && {
      status: "IN_PROGRESS" as const,
    }),

    // Search berdasarkan assessment title dan skill name.
    ...(search && {
      assessment: {
        is: {
          OR: [
            {
              title: {
                contains: search,
                mode: "insensitive" as const,
              },
            },
            {
              skillName: {
                contains: search,
                mode: "insensitive" as const,
              },
            },
          ],
        },
      },
    }),
  };

  // 3. Filter summary tidak mengikuti search dan status.
  const summaryWhere = {
    userId: BigInt(userId),
    status: "SUBMITTED" as const,
  };

  // 4. Hitung posisi data.
  const skip = (page - 1) * take;

  // 5. Ambil data, pagination, dan summary secara paralel.
  const [attempts, totalItems, totalAttempts, passedAttempts, failedAttempts] =
    await Promise.all([
      prisma.assessmentAttempt.findMany({
        where,
        select: {
          id: true,
          startedAt: true,
          submittedAt: true,
          status: true,
          score: true,
          isPassed: true,
          assessment: {
            select: {
              id: true,
              title: true,
              skillName: true,
              badgeIconUrl: true,
            },
          },
        },
        orderBy: {
          startedAt: "desc",
        },
        skip,
        take,
      }),

      prisma.assessmentAttempt.count({
        where,
      }),

      prisma.assessmentAttempt.count({
        where: summaryWhere,
      }),

      prisma.assessmentAttempt.count({
        where: {
          ...summaryWhere,
          isPassed: true,
        },
      }),

      prisma.assessmentAttempt.count({
        where: {
          ...summaryWhere,
          isPassed: false,
        },
      }),
    ]);

  // 6. Ubah BigInt ID menjadi string.
  return {
    attempts: attempts.map((attempt) => ({
      ...attempt,
      id: attempt.id.toString(),
      assessment: {
        ...attempt.assessment,
        id: attempt.assessment.id.toString(),
      },
    })),

    // 7. Informasi pagination.
    pagination: {
      page,
      take,
      totalItems,
      totalPages: Math.ceil(totalItems / take),
    },

    // 8. Summary seluruh submitted attempts.
    summary: {
      totalAttempts,
      passedAttempts,
      failedAttempts,
    },
  };
};

// Get User Assessment Result
export const getUserAssessmentResultService = async (
  attemptId: string,
  userId: string,
) => {
  const attempt = await prisma.assessmentAttempt.findFirst({
    where: {
      id: BigInt(attemptId),
      userId: BigInt(userId),
    },
    select: {
      id: true,
      status: true,
      score: true,
      isPassed: true,
      submittedAt: true,

      assessment: {
        select: {
          title: true,
          skillName: true,
        },
      },

      assessmentAnswers: {
        select: {
          selectedOption: {
            select: {
              isCorrect: true,
            },
          },
        },
      },

      // Ambil certificate jika tersedia.
      certificate: {
        select: {
          id: true,
          certificateCode: true,
          certificateUrl: true,
          issuedAt: true,
        },
      },
    },
  });

  if (!attempt) {
    throw new ApiError("Assessment attempt not found", 404);
  }

  if (attempt.status !== "SUBMITTED") {
    throw new ApiError("Assessment result is not available", 409);
  }

  const result = calculateAssessmentResult(attempt.assessmentAnswers);

  return {
    attemptId: attempt.id.toString(),
    title: attempt.assessment.title,
    skillName: attempt.assessment.skillName,
    passingScore: 75,
    score: attempt.score,
    isPassed: attempt.isPassed,
    correctCount: result.correctCount,
    incorrectCount: result.incorrectCount,
    submittedAt: attempt.submittedAt,

    // Certificate bisa null jika tidak ada.
    certificate: attempt.certificate
      ? {
          ...attempt.certificate,
          id: attempt.certificate.id.toString(),
        }
      : null,
  };
};
