// [BE] src/routes/preTest.routes.ts
import { Router } from "express";
import {
  authMiddleware,
  requireVerifiedEmail,
} from "../middlewares/auth.middleware.js";
import { authorizeRole } from "../middlewares/role.middleware.js";
import * as preTestController from "../controllers/preTest.controller.js";

export const preTestRoutes = Router();

// Admin endpoints: GET & PUT /admin/jobs/:jobId/pre-test
preTestRoutes.get(
  "/admin/jobs/:jobId/pre-test",
  authMiddleware,
  authorizeRole("ADMIN"),
  preTestController.getAdminPreTestHandler
);
preTestRoutes.put(
  "/admin/jobs/:jobId/pre-test",
  authMiddleware,
  authorizeRole("ADMIN"),
  preTestController.saveAdminPreTestHandler
);

// Applicant endpoints: GET & POST /jobs/:jobId/pre-test/*
preTestRoutes.get(
  "/jobs/:jobId/pre-test/questions",
  authMiddleware,
  authorizeRole("USER"),
  requireVerifiedEmail,
  preTestController.getApplicantPreTestHandler
);
preTestRoutes.post(
  "/jobs/:jobId/pre-test/submit",
  authMiddleware,
  authorizeRole("USER"),
  requireVerifiedEmail,
  preTestController.submitApplicantPreTestHandler
);

// Add to [BE] src/routes/preTest.routes.ts
preTestRoutes.delete(
  "/admin/jobs/:jobId/pre-test",
  authMiddleware,
  authorizeRole("ADMIN"),
  preTestController.deleteAdminPreTestHandler
);