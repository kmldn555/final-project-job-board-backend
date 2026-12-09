import "dotenv/config";
import { v2 as cloudinary } from "cloudinary";
import { ApiError } from "../utils/api-error.js";

const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

cloudinary.config({
  cloud_name: cloudName,
  api_key: apiKey,
  api_secret: apiSecret,
  secure: true,
});

export const uploadBufferToCloudinary = async (
  file: Express.Multer.File,
  folder = "jobboard/banners"
): Promise<string> => {
  if (!cloudName || !apiKey || !apiSecret) {
    throw new ApiError("Konfigurasi Cloudinary di .env belum lengkap", 500);
  }
  const dataUri = `data:${file.mimetype};base64,${file.buffer.toString("base64")}`;
  const result = await cloudinary.uploader.upload(dataUri, {
    folder,
    resource_type: "image",
  });
  return result.secure_url;
};