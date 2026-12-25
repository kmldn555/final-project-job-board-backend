import { Request, Response } from "express";

import {
  getUserCertificatesService,
  uploadCertificateService,
  verifyCertificateService,
} from "./certificates.service.js";
import type { CertificateVerificationParams } from "./certificates.validator.js";

// Get User Certificates
export const getUserCertificatesController = async (
  req: Request,
  res: Response,
) => {
  const userId = req.user!.userId;

  const result = await getUserCertificatesService(userId);

  res.status(200).json({
    message: "Certificates retrieved successfully",
    data: result,
  });
};

// Upload Certificate PDF
export const uploadCertificateController = async (
  req: Request,
  res: Response,
) => {
  const params = res.locals.validatedParams as {
    certificateId: string;
  };

  const userId = req.user!.userId;
  const file = req.file;

  const result = await uploadCertificateService(
    userId,
    params.certificateId,
    file,
  );

  res.status(200).json({
    message: "Certificate uploaded successfully",
    data: result,
  });
};

// Verify Public Certificate
export const verifyCertificateController = async (
  req: Request,
  res: Response,
) => {
  const params = res.locals.validatedParams as CertificateVerificationParams;

  const result = await verifyCertificateService(params.certificateCode);

  res.status(200).json({
    message: result.isValid
      ? "Certificate verified successfully"
      : "Certificate is invalid",
    data: result,
  });
};
