// [BE] src/config/cloudinary.ts
import { v2 as cloudinary } from "cloudinary";
import { createApiError } from "../utils/api-error.js";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

export const uploadBannerToCloudinary = (buffer: Buffer): Promise<string> =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: "jobboard/banners", resource_type: "image" },
      (error, result) => {
        if (error || !result) {
          return reject(createApiError("Failed to upload banner to Cloudinary", 500));
        }
        return resolve(result.secure_url);
      }
    );
    stream.end(buffer);
  });