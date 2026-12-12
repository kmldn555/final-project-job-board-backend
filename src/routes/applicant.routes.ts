// [BE] src/routes/applicant.routes.ts
import { Router } from "express";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { authorizeRole } from "../middlewares/role.middleware.js";
import * as applicantController from "../controllers/applicant.controller.js";

export const applicantRoutes = Router();

applicantRoutes.use(authMiddleware, authorizeRole("ADMIN"));

applicantRoutes.get("/jobs/:jobId/applicants", applicantController.getJobApplicantsHandler);
applicantRoutes.get("/applications/:id", applicantController.getApplicationDetailHandler);
applicantRoutes.patch("/applications/:id/status", applicantController.updateApplicationStatusHandler);