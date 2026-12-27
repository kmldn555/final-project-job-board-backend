// [BE] src/routes/me.routes.ts
import { Router } from "express";
import {
  authMiddleware,
  requireVerifiedEmail,
} from "../middlewares/auth.middleware.js";
import { authorizeRole } from "../middlewares/role.middleware.js";
import {
  listSavedJobIdsController,
  listSavedJobsController,
} from "../controllers/publicJob.controller.js";
import {
  getMyApplicationDetailController,
  getMyApplicationForJobController,
  listMyApplicationsController,
  withdrawMyApplicationController,
} from "../controllers/application.controller.js";

export const meRoutes = Router();

// Data milik akun sendiri: wajib login sebagai kandidat (USER).
meRoutes.use(authMiddleware, authorizeRole("USER"));

// Lowongan tersimpan berada di luar alur lamaran, jadi tidak mewajibkan
// verifikasi email.
meRoutes.get("/saved-jobs/ids", listSavedJobIdsController);
meRoutes.get("/saved-jobs", listSavedJobsController);

// Lamaran dan pre-test terkait langsung dengan alur apply: wajib email
// terverifikasi.
meRoutes.get(
  "/applications",
  requireVerifiedEmail,
  listMyApplicationsController,
);
meRoutes.get(
  "/applications/job/:jobId",
  requireVerifiedEmail,
  getMyApplicationForJobController,
);
meRoutes.get(
  "/applications/:id",
  requireVerifiedEmail,
  getMyApplicationDetailController,
);
meRoutes.patch(
  "/applications/:id/withdraw",
  requireVerifiedEmail,
  withdrawMyApplicationController,
);
