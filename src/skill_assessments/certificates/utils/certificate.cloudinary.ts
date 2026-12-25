import axios from "axios";
import crypto from "node:crypto";
import FormData from "form-data";

import { ApiError } from "../../../utils/api-error.js";

const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
const apiKey = process.env.CLOUDINARY_API_KEY;
const apiSecret = process.env.CLOUDINARY_API_SECRET;

const FOLDER = "jobboard/certificates";

const validateCloudinaryConfig = () => {
  if (!cloudName || !apiKey || !apiSecret) {
    throw new ApiError("Konfigurasi Cloudinary belum lengkap", 500);
  }
};

const generateSignature = (
  params: Record<string, string | number | boolean>,
): string => {
  const sortedParams = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join("&");

  return crypto
    .createHash("sha1")
    .update(sortedParams + apiSecret)
    .digest("hex");
};

// Upload certificate PDF
export const uploadCertificateToCloudinary = async (
  file: Express.Multer.File,
  certificateCode: string,
): Promise<{ secureUrl: string; publicId: string }> => {
  validateCloudinaryConfig();

  const timestamp = Math.floor(Date.now() / 1000);
  const publicId = `${certificateCode}.pdf`;

  const signature = generateSignature({
    folder: FOLDER,
    public_id: publicId,
    overwrite: true,
    timestamp,
  });

  const formData = new FormData();

  formData.append("file", file.buffer, {
    filename: `${certificateCode}.pdf`,
    contentType: "application/pdf",
  });

  formData.append("folder", FOLDER);
  formData.append("public_id", publicId);
  formData.append("overwrite", "true");
  formData.append("api_key", apiKey!);
  formData.append("timestamp", timestamp.toString());
  formData.append("signature", signature);

  try {
    const response = await axios.post(
      `https://api.cloudinary.com/v1_1/${cloudName}/raw/upload`,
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
    throw new ApiError("Failed to upload certificate PDF", 500);
  }
};
