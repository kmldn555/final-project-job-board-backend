import { NextFunction, Request, Response } from "express";
import multer, { FileFilterCallback } from "multer";
import path from "node:path";
import { ApiError } from "../../../utils/api-error.js";

const MAX_CERTIFICATE_SIZE = 2 * 1024 * 1024;

const ALLOWED_MIME_TYPE = "application/pdf";
const ALLOWED_EXTENSION = ".pdf";

const certificateFileFilter = (
  _req: Request,
  file: Express.Multer.File,
  cb: FileFilterCallback,
) => {
  const extension = path.extname(file.originalname).toLowerCase();

  const isValid =
    file.mimetype.toLowerCase() === ALLOWED_MIME_TYPE &&
    extension === ALLOWED_EXTENSION;

  if (!isValid) {
    return cb(new ApiError("File sertifikat harus berformat PDF", 400));
  }

  return cb(null, true);
};

const certificateUploader = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_CERTIFICATE_SIZE,
    files: 1,
  },
  fileFilter: certificateFileFilter,
});

export const uploadCertificatePDF = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  certificateUploader.single("certificate")(req, res, (error) => {
    if (error instanceof multer.MulterError) {
      if (error.code === "LIMIT_FILE_SIZE") {
        next(new ApiError("Ukuran file maksimal 2 MB", 400));
        return;
      }

      if (error.code === "LIMIT_UNEXPECTED_FILE") {
        next(
          new ApiError(
            "Field upload tidak valid. Gunakan field certificate",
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
