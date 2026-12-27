import { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../lib/prisma.js";
import { ApiError } from "../../utils/api-error.js";
import {
  AssessmentQueryParams,
  CreateAssessmentRequestInput,
  UpdateAssessmentRequestInput,
} from "./skill.assessment.validator.js";
import {
  deleteAssessmentBadge,
  uploadAssessmentBadge,
} from "./utils/assessment.cloudinary.js";

// ambil data skill assesment
export const getAssessmentsService = async (query: AssessmentQueryParams) => {
  // Filter Assessment aktif
  const where: Prisma.AssessmentWhereInput = {
    deletedAt: null,
    ...(query.status && {
      status: query.status,
    }),
    ...(query.search && {
      OR: [
        {
          title: {
            contains: query.search,
            mode: "insensitive",
          },
        },
        {
          skillName: {
            contains: query.search,
            mode: "insensitive",
          },
        },
      ],
    }),
  };

  // Menghitung statistik seluruh Assessment aktif
  const totalAssessments = await prisma.assessment.count({
    where: { deletedAt: null },
  });

  const publishedCount = await prisma.assessment.count({
    where: {
      deletedAt: null,
      status: "PUBLISHED",
    },
  });

  const draftCount = await prisma.assessment.count({
    where: {
      deletedAt: null,
      status: "DRAFT",
    },
  });

  // Mengambil daftar Assessment
  const assessments = await prisma.assessment.findMany({
    where,
    select: {
      id: true,
      title: true,
      skillName: true,
      status: true,
      updatedAt: true,
      _count: {
        select: {
          assessmentQuestions: {
            where: {
              deletedAt: null,
            },
          },
        },
      },
    },
    orderBy: {
      updatedAt: query.sortOrder,
    },
    skip: (query.page - 1) * query.take,
    take: query.take,
  });

  // Menghitung total hasil filter
  const totalItems = await prisma.assessment.count({
    where,
  });

  return {
    statistics: {
      totalAssessments,
      publishedCount,
      draftCount,
    },

    assessments: assessments.map((assessment) => ({
      id: assessment.id.toString(),
      title: assessment.title,
      skillName: assessment.skillName,
      questions: assessment._count.assessmentQuestions,
      status: assessment.status,
      updatedAt: assessment.updatedAt,
    })),

    pagination: {
      page: query.page,
      take: query.take,
      totalItems,
      totalPages: Math.ceil(totalItems / query.take),
    },
  };
};

// create skill assessment
export const createAssessmentService = async (
  userId: bigint,
  data: CreateAssessmentRequestInput,
  file?: Express.Multer.File,
) => {
  // 1. Upload badge jika file tersedia
  let uploadedBadge: {
    secureUrl: string;
    publicId: string;
  } | null = null;

  if (file) {
    uploadedBadge = await uploadAssessmentBadge(file);
  }

  try {
    // 2. Simpan assessment, questions, dan options
    const assessment = await prisma.$transaction(async (tx) => {
      return tx.assessment.create({
        data: {
          title: data.title,
          description: data.description,
          skillName: data.skillName,
          badgeName: data.badgeName || null,
          badgeIconUrl: uploadedBadge?.secureUrl ?? null,
          status: data.status,
          createdById: userId,

          assessmentQuestions: {
            create: data.questions.map((question) => ({
              questionText: question.questionText,

              assessmentOptions: {
                create: (["A", "B", "C"] as const).map((label) => ({
                  label,
                  optionText: question.options[label],
                  isCorrect: question.correctAnswer === label,
                })),
              },
            })),
          },
        },
        include: {
          assessmentQuestions: {
            include: {
              assessmentOptions: true,
            },
          },
        },
      });
    });

    return assessment;
  } catch (error) {
    // 3. Hapus badge jika transaksi database gagal
    if (uploadedBadge) {
      try {
        await deleteAssessmentBadge(uploadedBadge.publicId);
      } catch (cleanupError) {
        console.error("Failed to cleanup assessment badge:", cleanupError);
      }
    }

    // 4. Error asli
    if (error instanceof ApiError) {
      throw error;
    }

    throw new ApiError("Failed to create skill assessment", 500);
  }
};

// fitur edit

// mengambil data assessment

export const getAssessmentDetailService = async (id: bigint) => {
  const assessment = await prisma.assessment.findFirst({
    where: {
      id,
      deletedAt: null,
    },
    include: {
      assessmentQuestions: {
        where: {
          deletedAt: null,
        },
        include: {
          assessmentOptions: {
            where: {
              deletedAt: null,
            },
            orderBy: {
              label: "asc",
            },
          },
        },
      },
    },
  });

  if (!assessment) {
    throw new ApiError("Assessment not found", 404);
  }

  return assessment;
};

const getAssessmentBadgePublicId = (
  secureUrl: string | null,
): string | null => {
  if (!secureUrl) return null;

  try {
    const pathname = new URL(secureUrl).pathname;
    const uploadIndex = pathname.indexOf("/upload/");

    if (uploadIndex === -1) return null;

    let publicId = pathname.slice(uploadIndex + 8);

    // Menghilangkan version Cloudinary, misalnya v123456/
    publicId = publicId.replace(/^v\d+\//, "");

    // Menghilangkan ekstensi file
    publicId = publicId.replace(/\.[^/.]+$/, "");

    return decodeURIComponent(publicId);
  } catch {
    return null;
  }
};

export const updateAssessmentService = async (
  id: bigint,
  data: UpdateAssessmentRequestInput,
  file?: Express.Multer.File,
) => {
  // 1. Ambil assessment lama beserta questions dan options
  const existingAssessment = await prisma.assessment.findFirst({
    where: {
      id,
      deletedAt: null,
    },
    include: {
      assessmentQuestions: {
        where: {
          deletedAt: null,
        },
        include: {
          assessmentOptions: {
            where: {
              deletedAt: null,
            },
          },
        },
      },
    },
  });

  if (!existingAssessment) {
    throw new ApiError("Assessment not found", 404);
  }

  if (existingAssessment.status === "PUBLISHED" && data.status === "DRAFT") {
    throw new ApiError("Published assessment cannot be changed to draft", 400);
  }

  // 2. Validasi kepemilikan question dan option ID
  const existingQuestions = existingAssessment.assessmentQuestions;

  // Validasi duplicate Question ID
  const submittedIds = data.questions
    .filter((question) => question.id)
    .map((question) => question.id);

  if (new Set(submittedIds).size !== submittedIds.length) {
    throw new ApiError("Duplicate question ID", 400);
  }

  for (const question of data.questions) {
    // Question baru
    if (!question.id) {
      const hasOptionId = (["A", "B", "C"] as const).some(
        (label) => question.options[label].id,
      );

      if (hasOptionId) {
        throw new ApiError("New question must not contain option IDs", 400);
      }

      continue;
    }

    // Question lama harus berasal dari assessment ini
    const existingQuestion = existingQuestions.find(
      (item) => item.id.toString() === question.id,
    );

    if (!existingQuestion) {
      throw new ApiError("Invalid question ID", 400);
    }

    // Validasi option ID A, B, C
    for (const label of ["A", "B", "C"] as const) {
      const optionId = question.options[label].id;

      if (!optionId) {
        throw new ApiError(
          `Option ${label} ID is required for existing question`,
          400,
        );
      }

      const existingOption = existingQuestion.assessmentOptions.find(
        (item) => item.id.toString() === optionId,
      );

      if (!existingOption || existingOption.label !== label) {
        throw new ApiError(`Invalid option ${label} ID`, 400);
      }
    }
  }

  // 3. Menyiapkan perubahan badge
  const oldBadgePublicId = getAssessmentBadgePublicId(
    existingAssessment.badgeIconUrl,
  );

  let uploadedBadge: {
    secureUrl: string;
    publicId: string;
  } | null = null;

  console.log("REMOVE BADGE DEBUG:", {
    removeBadge: data.removeBadge,
    badgeName: data.badgeName,
    status: data.status,
    file: Boolean(file),
  });

  // 4. Tentukan URL badge akhir
  let finalBadgeUrl = existingAssessment.badgeIconUrl;

  if (data.removeBadge) {
    if (data.status !== "DRAFT") {
      throw new ApiError(
        "Badge cannot be removed from a published assessment",
        400,
      );
    }

    finalBadgeUrl = null;
  }

  if (file && data.removeBadge) {
    throw new ApiError("Cannot upload and remove badge at the same time", 400);
  }

  // 5. Validasi badge untuk status Published
  if (data.status === "PUBLISHED") {
    if (!data.badgeName?.trim()) {
      throw new ApiError("Badge name is required", 400);
    }

    // Jika tidak ada file baru, badge lama harus tersedia
    if (!file && !finalBadgeUrl) {
      throw new ApiError("Badge image is required", 400);
    }
  }

  // 6. Upload badge baru jika tersedia
  if (file) {
    uploadedBadge = await uploadAssessmentBadge(file);
    finalBadgeUrl = uploadedBadge.secureUrl;
  }

  // 7. Update assessment dan relasinya dalam transaction
  try {
    const updatedAssessment = await prisma.$transaction(async (tx) => {
      const assessment = await tx.assessment.update({
        where: {
          id,
        },
        data: {
          title: data.title,
          description: data.description,
          skillName: data.skillName,
          badgeName: data.badgeName || null,
          badgeIconUrl: finalBadgeUrl,
          status: data.status,
        },
      });

      // Update atau create questions
      for (const question of data.questions) {
        // Question lama
        if (question.id) {
          await tx.assessmentQuestion.update({
            where: {
              id: BigInt(question.id),
            },
            data: {
              questionText: question.questionText,
            },
          });

          // Update options A, B, C
          for (const label of ["A", "B", "C"] as const) {
            const option = question.options[label];

            await tx.assessmentOption.update({
              where: {
                id: BigInt(option.id!),
              },
              data: {
                optionText: option.optionText,
                isCorrect: question.correctAnswer === label,
              },
            });
          }
        } else {
          // Question baru
          await tx.assessmentQuestion.create({
            data: {
              assessmentId: id,
              questionText: question.questionText,
              assessmentOptions: {
                create: (["A", "B", "C"] as const).map((label) => ({
                  label,
                  optionText: question.options[label].optionText,
                  isCorrect: question.correctAnswer === label,
                })),
              },
            },
          });
        }
      }

      // Soft delete questions yang tidak dikirim oleh frontend
      const submittedQuestionIds = data.questions
        .filter((question) => question.id)
        .map((question) => BigInt(question.id!));

      const questionsToDelete = existingQuestions.filter(
        (question) => !submittedQuestionIds.includes(question.id),
      );

      const deletedAt = new Date();

      for (const question of questionsToDelete) {
        // Soft delete options
        await tx.assessmentOption.updateMany({
          where: {
            questionId: question.id,
            deletedAt: null,
          },
          data: {
            deletedAt,
          },
        });

        // Soft delete question
        await tx.assessmentQuestion.update({
          where: {
            id: question.id,
          },
          data: {
            deletedAt,
          },
        });
      }

      return assessment;
    });

    // Hapus badge lama jika badge diganti atau dihapus
    if (oldBadgePublicId && (file || data.removeBadge)) {
      try {
        await deleteAssessmentBadge(oldBadgePublicId);
      } catch (cleanupError) {
        console.error("Failed to delete old assessment badge:", cleanupError);
      }
    }

    return updatedAssessment;
  } catch (error) {
    // Hapus badge baru jika transaksi database gagal
    if (uploadedBadge) {
      try {
        await deleteAssessmentBadge(uploadedBadge.publicId);
      } catch (cleanupError) {
        console.error("Failed to cleanup assessment badge:", cleanupError);
      }
    }

    if (error instanceof ApiError) {
      throw error;
    }

    throw new ApiError("Failed to update skill assessment", 500);
  }
};

// Fitur delete
export const deleteAssessmentService = async (id: bigint) => {
  return prisma.$transaction(async (tx) => {
    // 1. Cari assessment yang masih aktif dan belum memiliki attempt
    const assessment = await tx.assessment.findFirst({
      where: {
        id,
        deletedAt: null,
        assessmentAttempts: {
          none: {},
        },
      },
    });

    // 2. Jika tidak ditemukan, assessment tidak tersedia
    if (!assessment) {
      throw new ApiError("Assessment not found", 404);
    }

    // 3. Soft delete assessment
    await tx.assessment.update({
      where: {
        id,
      },
      data: {
        deletedAt: new Date(),
      },
    });

    return {
      message: "Assessment deleted successfully",
    };
  });
};

