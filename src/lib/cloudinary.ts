import "dotenv/config";
import { v2 as cloudinary } from "cloudinary";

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
