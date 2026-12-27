import axios from "axios";
import crypto from "crypto";

import FormData from "form-data";
import { ApiError } from "../../../utils/api-error.js";

const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
const apiKey = process.env.CLOUDINARY_API_KEY;
const apiSecret = process.env.CLOUDINARY_API_SECRET;

const FOLDER = "jobboard/assessment-badges";

const validateCloudinaryConfig = () => {
  if (!cloudName || !apiKey || !apiSecret) {
    throw new ApiError("Konfigurasi Cloudinary belum lengkap", 500);
  }
};

const generateSignature = (params: Record<string, string | number>): string => {
  const sortedParams = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join("&");

  return crypto
    .createHash("sha1")
    .update(sortedParams + apiSecret)
    .digest("hex");
};

// Upload badge assessment
export const uploadAssessmentBadge = async (
  file: Express.Multer.File,
): Promise<{ secureUrl: string; publicId: string }> => {
  validateCloudinaryConfig();

  const timestamp = Math.floor(Date.now() / 1000);

  const signature = generateSignature({
    folder: FOLDER,
    timestamp,
  });

  const formData = new FormData();

  formData.append("file", file.buffer, {
    filename: file.originalname,
    contentType: file.mimetype,
  });

  formData.append("folder", FOLDER);
  formData.append("api_key", apiKey!);
  formData.append("timestamp", timestamp.toString());
  formData.append("signature", signature);

  try {
    const response = await axios.post(
      `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
      formData,
      {
        headers: formData.getHeaders(),
      },
    );

    return {
      secureUrl: response.data.secure_url,
      publicId: response.data.public_id,
    };
  } catch {
    throw new ApiError("Failed to upload assessment badge", 500);
  }
};

// Delete badge assessment
export const deleteAssessmentBadge = async (
  publicId: string,
): Promise<void> => {
  validateCloudinaryConfig();

  const timestamp = Math.floor(Date.now() / 1000);

  const signature = generateSignature({
    public_id: publicId,
    timestamp,
  });

  const formData = new FormData();

  formData.append("public_id", publicId);
  formData.append("api_key", apiKey!);
  formData.append("timestamp", timestamp.toString());
  formData.append("signature", signature);

  try {
    await axios.post(
      `https://api.cloudinary.com/v1_1/${cloudName}/image/destroy`,
      formData,
      {
        headers: formData.getHeaders(),
      },
    );
  } catch {
    throw new ApiError("Failed to delete assessment badge", 500);
  }
};
