import { ApiError } from "../utils/api-error.js";
import { buildPaginationMeta } from "../utils/response.util.js";
import { prisma } from "../lib/prisma.js";
import {
  destroyCloudinaryRaw,
  resolveCvUrl,
  uploadCvDocument,
  type UploadedImage,
} from "../lib/cloudinary.js";
import {
  formatMissingProfileMessage,
  getMissingProfileFields,
} from "../utils/profile-completeness.js";
import { sanitizeCvFileName, validateCvFile } from "../utils/cv-file.js";
import * as applicationRepo from "../repositories/application.repository.js";
import type {
  ApplicationJobSummary,
  MyApplicationDetailRow,
  MyApplicationListRow,
} from "../repositories/application.repository.js";
import type {
  ApplicationStatusValue,
  MyApplicationsQuery,
} from "../validators/application.validator.js";

const WITHDRAWABLE_STATUSES = new Set<ApplicationStatusValue>([
  "PENDING_TEST",
  "PENDING",
  "PROCESSED",
  "INTERVIEW",
]);

export type CvStorageDeps = {
  uploadCv: (buffer: Buffer, originalName: string) => Promise<UploadedImage>;
  destroyCv: (publicId: string | null | undefined) => Promise<void>;
};

const defaultCvStorage: CvStorageDeps = {
  uploadCv: uploadCvDocument,
  destroyCv: destroyCloudinaryRaw,
};

const toBigIntId = (id: string, label = "ID"): bigint => {
  try {
    return BigInt(id);
  } catch {
    throw new ApiError(`Format ${label} tidak valid`, 400);
  }
};

const isJobOpen = (job: ApplicationJobSummary, now: Date) =>
  job.isPublished && job.deletedAt === null && job.deadline >= now;

const serializeJobSummary = (job: ApplicationJobSummary, now: Date) => ({
  id: job.id.toString(),
  title: job.jobTitle,
  category: job.category,
  city: job.city,
  province: job.province,
  employmentType: job.employmentType,
  workMode: job.workMode,
  salaryMin: job.salaryMin,
  salaryMax: job.salaryMax,
  bannerUrl: job.bannerUrl,
  tags: job.tags,
  deadline: job.deadline,
  createdAt: job.createdAt,
  isOpen: isJobOpen(job, now),
  hasPreSelectionTest: Boolean(job.hasPreSelectionTest && job.preSelectionTest),
  passingScore: job.preSelectionTest?.passingScore ?? null,
  company: {
    id: job.company.id.toString(),
    name: job.company.name,
    slug: job.company.slug,
    logo: job.company.logo,
    industry: job.company.industry,
    city: job.company.city,
  },
});

const serializeMyApplicationBase = (row: MyApplicationListRow, now: Date) => ({
  id: row.id.toString(),
  status: row.status,
  expectedSalary: row.expectedSalary,
  testScore: row.testScore,
  isPriority: row.isPriority,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
  rejectionReason: row.status === "REJECTED" ? row.rejectionReason : null,
  cvUrl: resolveCvUrl(row.cvPublicId, row.cvUrl),
  cvFileName: row.cvFileName ?? null,
  canWithdraw: WITHDRAWABLE_STATUSES.has(row.status),
  job: serializeJobSummary(row.jobPosting, now),
});

const serializeMyApplicationDetail = (
  row: MyApplicationDetailRow,
  now: Date,
) => {
  const base = serializeMyApplicationBase(row, now);
  const history =
    row.statusHistory.length > 0
      ? row.statusHistory.map((item) => ({
          id: item.id.toString(),
          status: item.status,
          note: item.note,
          createdAt: item.createdAt,
        }))
      : [
          {
            id: "initial",
            status: row.status,
            note: "Lamaran dibuat",
            createdAt: row.createdAt,
          },
        ];

  return {
    ...base,
    interviews: row.interviews.map((interview) => ({
      id: interview.id.toString(),
      scheduledAt: interview.scheduledAt,
      locationOrLink: interview.locationOrLink,
      notes: interview.notes,
      createdAt: interview.createdAt,
    })),
    statusHistory: history,
  };
};

export const applyToJobService = async (
  userIdStr: string,
  jobIdStr: string,
  expectedSalary: number,
  file?: Express.Multer.File,
  storage: CvStorageDeps = defaultCvStorage,
) => {
  const userId = toBigIntId(userIdStr, "User ID");
  const jobId = toBigIntId(jobIdStr, "Job ID");

  if (!file) {
    throw new ApiError(
      "CV wajib diunggah (PDF, DOC, atau DOCX, maksimal 5 MB)",
      400,
    );
  }

  const fileError = validateCvFile(file);
  if (fileError) {
    throw new ApiError(fileError, 400);
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      status: true,
      deletedAt: true,
      isEmailVerified: true,
      userProfile: true,
    },
  });

  if (!user || user.deletedAt) {
    throw new ApiError("Akun tidak ditemukan", 404);
  }

  if (user.status !== "ACTIVE") {
    throw new ApiError("Akun tidak aktif", 403);
  }

  if (!user.isEmailVerified) {
    throw new ApiError(
      "Email belum diverifikasi. Verifikasi email terlebih dahulu sebelum melamar.",
      403,
    );
  }

  const missingFields = getMissingProfileFields(user.userProfile);
  if (missingFields.length > 0) {
    throw new ApiError(
      `${formatMissingProfileMessage(missingFields)} Silakan lengkapi profil terlebih dahulu.`,
      400,
    );
  }

  const job = await applicationRepo.findJobForApplication(jobId);

  if (!job) {
    throw new ApiError("Lowongan tidak ditemukan", 404);
  }

  if (job.deadline < new Date()) {
    throw new ApiError(
      "Lowongan sudah ditutup dan tidak menerima lamaran baru.",
      400,
    );
  }

  const existing = await applicationRepo.findApplicationByUserAndJob(
    userId,
    jobId,
  );
  if (existing) {
    throw new ApiError("Kamu sudah pernah melamar lowongan ini.", 409);
  }

  const activePriority =
    await applicationRepo.findActivePriorityReviewSubscription(userId);
  const testRequired = Boolean(job.hasPreSelectionTest && job.preSelectionTest);
  const status = testRequired ? "PENDING_TEST" : "PENDING";
  const historyNote = testRequired
    ? "Lamaran dibuat. Menunggu penyelesaian pre-selection test."
    : "Lamaran dikirim.";

  let uploaded: UploadedImage;
  try {
    uploaded = await storage.uploadCv(file.buffer, file.originalname);
  } catch (error) {
    console.error("Upload CV gagal:", error);
    throw new ApiError("Gagal mengunggah CV. Silakan coba lagi.", 502);
  }

  try {
    const created = await applicationRepo.createApplicationWithHistory({
      userId,
      jobPostingId: jobId,
      cvUrl: uploaded.url,
      cvPublicId: uploaded.publicId,
      cvFileName: sanitizeCvFileName(file.originalname),
      expectedSalary,
      status,
      isPriority: Boolean(activePriority),
      historyNote,
    });

    return serializeMyApplicationDetail(created, new Date());
  } catch (error) {
    await storage.destroyCv(uploaded.publicId);

    if ((error as { code?: string })?.code === "P2002") {
      throw new ApiError("Kamu sudah pernah melamar lowongan ini.", 409);
    }

    throw error;
  }
};

export const listMyApplicationsService = async (
  userIdStr: string,
  query: MyApplicationsQuery,
) => {
  const userId = toBigIntId(userIdStr, "User ID");
  const skip = (query.page - 1) * query.limit;
  const [rows, totalItems] = await Promise.all([
    applicationRepo.findMyApplications(userId, query, skip, query.limit),
    applicationRepo.countMyApplications(userId, query.status),
  ]);
  const now = new Date();

  return {
    items: rows.map((row) => serializeMyApplicationBase(row, now)),
    meta: buildPaginationMeta(totalItems, query.page, query.limit),
  };
};

export const getMyApplicationDetailService = async (
  userIdStr: string,
  applicationIdStr: string,
) => {
  const userId = toBigIntId(userIdStr, "User ID");
  const applicationId = toBigIntId(applicationIdStr, "Application ID");
  const row = await applicationRepo.findMyApplicationById(
    userId,
    applicationId,
  );

  if (!row) {
    throw new ApiError("Lamaran tidak ditemukan", 404);
  }

  return serializeMyApplicationDetail(row, new Date());
};

export const getMyApplicationForJobService = async (
  userIdStr: string,
  jobIdStr: string,
) => {
  const userId = toBigIntId(userIdStr, "User ID");
  const jobId = toBigIntId(jobIdStr, "Job ID");
  const row = await applicationRepo.findMyApplicationSummaryByJob(
    userId,
    jobId,
  );

  if (!row) {
    return { applied: false, application: null };
  }

  return {
    applied: true,
    application: {
      id: row.id.toString(),
      jobId: row.jobPostingId.toString(),
      status: row.status,
      testScore: row.testScore,
      testRequired: row.status === "PENDING_TEST",
      createdAt: row.createdAt,
    },
  };
};

export const withdrawMyApplicationService = async (
  userIdStr: string,
  applicationIdStr: string,
) => {
  const userId = toBigIntId(userIdStr, "User ID");
  const applicationId = toBigIntId(applicationIdStr, "Application ID");
  const row = await applicationRepo.findMyApplicationById(
    userId,
    applicationId,
  );

  if (!row) {
    throw new ApiError("Lamaran tidak ditemukan", 404);
  }

  if (row.status === "WITHDRAWN") {
    throw new ApiError("Lamaran ini sudah ditarik.", 409);
  }

  if (!WITHDRAWABLE_STATUSES.has(row.status)) {
    throw new ApiError(
      "Lamaran dengan status saat ini tidak dapat ditarik.",
      409,
    );
  }

  const updated = await applicationRepo.withdrawApplicationWithHistory(
    applicationId,
    "Lamaran ditarik oleh kandidat.",
  );

  return serializeMyApplicationDetail(updated, new Date());
};
