import { NextFunction, Request, Response } from "express";
import multer, { FileFilterCallback } from "multer";
import path from "node:path";
import { ApiError } from "../utils/api-error.js";

const MAX_IMAGE_SIZE = 1024 * 1024; // 1 MB
const ALLOWED_MIME_TYPES = ["image/jpeg", "image/jpg", "image/png"];
const ALLOWED_EXTENSIONS = [".jpg", ".jpeg", ".png"];

const createImageUploader = (fieldName: string) =>
  multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: MAX_IMAGE_SIZE,
      files: 1,
    },
    fileFilter: (_req, file, callback) => {
      const extension = path.extname(file.originalname).toLowerCase();

      if (
        !ALLOWED_MIME_TYPES.includes(file.mimetype.toLowerCase()) ||
        !ALLOWED_EXTENSIONS.includes(extension)
      ) {
        callback(new ApiError("File harus berformat JPG, JPEG, atau PNG", 400));
        return;
      }

      callback(null, true);
    },
  }).single(fieldName);

const wrapUpload =
  (handler: ReturnType<typeof createImageUploader>) =>
  (req: Request, res: Response, next: NextFunction) => {
    handler(req, res, (error: unknown) => {
      if (error instanceof multer.MulterError) {
        if (error.code === "LIMIT_FILE_SIZE") {
          next(new ApiError("Ukuran file maksimal 1 MB", 400));
          return;
        }

        if (error.code === "LIMIT_UNEXPECTED_FILE") {
          next(
            new ApiError(
              "Field upload tidak valid. Kirim tepat satu file pada field yang benar",
              400,
            ),
          );
          return;
        }

        next(new ApiError(`Upload file gagal: ${error.message}`, 400));
        return;
      }

      if (error) {
        next(error);
        return;
      }

      next();
    });
  };
const bannerFileFilter = (
  _req: Request,
  file: Express.Multer.File,
  cb: FileFilterCallback,
) => {
  const ext = path.extname(file.originalname).toLowerCase();
  const isValid =
    ALLOWED_MIME_TYPES.includes(file.mimetype) &&
    ALLOWED_EXTENSIONS.includes(ext);
  if (!isValid) {
    return cb(
      new ApiError("Format gambar hanya mendukung .jpg, .jpeg, atau .png", 400),
    );
  }
  return cb(null, true);
};

export const uploadBanner = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_SIZE },
  fileFilter: bannerFileFilter,
});
export const profilePhotoUpload = wrapUpload(createImageUploader("photo"));

export const companyLogoUpload = wrapUpload(createImageUploader("logo"));

// upload badge
const ALLOWED_BADGE_MIMES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/svg+xml",
];

const ALLOWED_BADGE_EXTS = [".jpg", ".jpeg", ".png", ".svg"];
const MAX_BADGE_SIZE = 2 * 1024 * 1024;

const assessmentBadgeFileFilter = (
  _req: Request,
  file: Express.Multer.File,
  cb: FileFilterCallback,
) => {
  const ext = path.extname(file.originalname).toLowerCase();

  const isValid =
    ALLOWED_BADGE_MIMES.includes(file.mimetype) &&
    ALLOWED_BADGE_EXTS.includes(ext);

  if (!isValid) {
    return cb(
      new ApiError(
        "Format badge hanya mendukung .jpg, .jpeg, .png, atau .svg",
        400,
      ),
    );
  }

  return cb(null, true);
};

export const uploadAssessmentBadge = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_BADGE_SIZE },
  fileFilter: assessmentBadgeFileFilter,
});
