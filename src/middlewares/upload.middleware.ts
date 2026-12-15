// [BE] src/middlewares/upload.middleware.ts
import multer, { FileFilterCallback } from "multer";
import path from "path";
import { Request } from "express";
import { ApiError } from "../utils/api-error.js";

const ALLOWED_MIMES = ["image/jpeg", "image/jpg", "image/png"];
const ALLOWED_EXTS = [".jpg", ".jpeg", ".png"];
const MAX_BANNER_SIZE = 1 * 1024 * 1024;

const bannerFileFilter = (
  _req: Request,
  file: Express.Multer.File,
  cb: FileFilterCallback,
) => {
  const ext = path.extname(file.originalname).toLowerCase();
  const isValid =
    ALLOWED_MIMES.includes(file.mimetype) && ALLOWED_EXTS.includes(ext);
  if (!isValid) {
    return cb(
      new ApiError("Format gambar hanya mendukung .jpg, .jpeg, atau .png", 400),
    );
  }
  return cb(null, true);
};

export const uploadBanner = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_BANNER_SIZE },
  fileFilter: bannerFileFilter,
});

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
