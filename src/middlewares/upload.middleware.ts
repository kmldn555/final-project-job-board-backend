// [BE] src/middlewares/upload.middleware.ts
import multer, { FileFilterCallback } from "multer";
import path from "path";
import { Request } from "express";
import { createApiError } from "../utils/api-error.js";

const ALLOWED_MIMES = ["image/jpeg", "image/jpg", "image/png"];
const ALLOWED_EXTS = [".jpg", ".jpeg", ".png"];
const MAX_BANNER_SIZE = 1 * 1024 * 1024;

const bannerFileFilter = (
  _req: Request,
  file: Express.Multer.File,
  cb: FileFilterCallback
) => {
  const ext = path.extname(file.originalname).toLowerCase();
  const isValid = ALLOWED_MIMES.includes(file.mimetype) && ALLOWED_EXTS.includes(ext);
  if (!isValid) {
    return cb(createApiError("Format gambar hanya mendukung .jpg, .jpeg, atau .png", 400));
  }
  return cb(null, true);
};

export const uploadBanner = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_BANNER_SIZE },
  fileFilter: bannerFileFilter,
});