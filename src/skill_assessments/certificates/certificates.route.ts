import express from "express";

import {
  getUserCertificatesController,
  uploadCertificateController,
  verifyCertificateController,
} from "./certificates.controller.js";

import { certificateUploadParamsSchema, certificateVerificationParamsSchema } from "./certificates.validator.js";

import { authMiddleware } from "../../middlewares/auth.middleware.js";
import { authorizeRole } from "../../middlewares/role.middleware.js";
import { validate } from "../../middlewares/validation.fe.middleware.js";
import { uploadCertificatePDF } from "./middlewares/certificates.upload.middleware.js";

export const userCertificatesRoutes = express.Router();

userCertificatesRoutes.use(authMiddleware, authorizeRole("USER"));

// Get User Certificates
userCertificatesRoutes.get("/certificates", getUserCertificatesController);

// Upload Certificate PDF
userCertificatesRoutes.post(
  "/certificates/:certificateId/upload",
  validate(certificateUploadParamsSchema, "params"),
  uploadCertificatePDF,
  uploadCertificateController,
);

// Public Certificate Verification
export const publicCertificatesRoutes = express.Router();

publicCertificatesRoutes.get(
  "/certificates/verify/:certificateCode",
  validate(certificateVerificationParamsSchema, "params"),
  verifyCertificateController,
);
