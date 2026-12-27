import "dotenv/config";
import { randomUUID } from "node:crypto";
import { v2 as cloudinary } from "cloudinary";
import {
  getCvExtension,
  getCvFormatFromPublicId,
} from "../utils/cv-file.js";

const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
const apiKey = process.env.CLOUDINARY_API_KEY;
const apiSecret = process.env.CLOUDINARY_API_SECRET;

if (!cloudName || !apiKey || !apiSecret) {
  throw new Error("Cloudinary belum dikonfigurasi");
}

cloudinary.config({
  cloud_name: cloudName,
  api_key: apiKey,
  api_secret: apiSecret,
  secure: true,
});

const PROFILE_PHOTO_FOLDER = "job-board/profile-pictures";
const COMPANY_LOGO_FOLDER = "job-board/company-logos";
const CV_FOLDER = "job-board/cvs";
const CV_URL_TTL_SECONDS = 60 * 60; // signed URL berlaku 1 jam

export type UploadedImage = {
  url: string;
  publicId: string;
};

/**
 * Upload buffer gambar ke Cloudinary melalui upload_stream.
 * Buffer sudah harus lolos validasi mimetype, ekstensi, dan magic bytes.
 */
const uploadImage = (
  buffer: Buffer,
  folder: string,
): Promise<UploadedImage> => {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: "image",
        overwrite: false,
        // Batasi dimensi agar file tidak membengkak setelah upload.
        transformation: [{ width: 1000, height: 1000, crop: "limit" }],
      },
      (error, result) => {
        if (error || !result) {
          reject(error ?? new Error("Upload gambar gagal"));
          return;
        }

        resolve({
          url: result.secure_url,
          publicId: result.public_id,
        });
      },
    );

    uploadStream.end(buffer);
  });
};

export const uploadProfilePhoto = (buffer: Buffer) =>
  uploadImage(buffer, PROFILE_PHOTO_FOLDER);

export const uploadCompanyLogo = (buffer: Buffer) =>
  uploadImage(buffer, COMPANY_LOGO_FOLDER);

/**
 * Upload CV sebagai raw asset bertipe authenticated agar file tidak dapat
 * diakses publik. Akses hanya lewat signed URL berbatas waktu dari backend.
 */
export const uploadCvDocument = (
  buffer: Buffer,
  originalName: string,
): Promise<UploadedImage> => {
  const extension = getCvExtension(originalName) || ".pdf";
  const publicId = `${CV_FOLDER}/${randomUUID()}${extension}`;

  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        public_id: publicId,
        resource_type: "raw",
        type: "authenticated",
        overwrite: false,
      },
      (error, result) => {
        if (error || !result) {
          reject(error ?? new Error("Upload CV gagal"));
          return;
        }

        resolve({
          url: result.secure_url,
          publicId: result.public_id,
        });
      },
    );

    uploadStream.end(buffer);
  });
};

export const buildSignedCvUrl = (
  publicId: string,
  expiresInSeconds = CV_URL_TTL_SECONDS,
): string => {
  const format = getCvFormatFromPublicId(publicId);

  return cloudinary.utils.private_download_url(publicId, format, {
    resource_type: "raw",
    type: "authenticated",
    expires_at: Math.floor(Date.now() / 1000) + expiresInSeconds,
  });
};

export const resolveCvUrl = (
  cvPublicId: string | null | undefined,
  fallbackUrl: string,
): string => {
  if (!cvPublicId) {
    return fallbackUrl;
  }

  try {
    return buildSignedCvUrl(cvPublicId);
  } catch (error) {
    console.error("Gagal membuat signed URL CV:", error);
    return fallbackUrl;
  }
};

/**
 * Hapus aset CV dari Cloudinary. Kegagalan tidak menggagalkan request utama.
 */
export const destroyCloudinaryRaw = async (
  publicId: string | null | undefined,
): Promise<void> => {
  if (!publicId) {
    return;
  }

  try {
    await cloudinary.uploader.destroy(publicId, {
      resource_type: "raw",
      type: "authenticated",
      invalidate: true,
    });
  } catch (error) {
    console.error("Gagal menghapus CV dari Cloudinary:", error);
  }
};

/**
 * Hapus aset gambar dari Cloudinary.
 * Kegagalan penghapusan tidak boleh menggagalkan request utama.
 */
export const destroyCloudinaryImage = async (
  publicId: string | null | undefined,
): Promise<void> => {
  if (!publicId) {
    return;
  }

  try {
    await cloudinary.uploader.destroy(publicId, {
      resource_type: "image",
      invalidate: true,
    });
  } catch (error) {
    console.error("Gagal menghapus gambar lama dari Cloudinary:", error);
  }
};
