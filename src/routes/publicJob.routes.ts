// [BE] src/routes/publicJob.routes.ts
import { Router } from "express";
import {
  authMiddleware,
  requireVerifiedEmail,
} from "../middlewares/auth.middleware.js";
import { authorizeRole } from "../middlewares/role.middleware.js";
import * as publicJobController from "../controllers/publicJob.controller.js";
import { applyJobController } from "../controllers/application.controller.js";
import { cvUpload } from "../middlewares/upload.middleware.js";

export const publicJobRoutes = Router();

// Endpoint publik: kandidat dan guest boleh melihat lowongan.
publicJobRoutes.get("/", publicJobController.listPublicJobsController);
publicJobRoutes.get("/stats", publicJobController.getPublicJobStatsController);
publicJobRoutes.get("/:id", publicJobController.getPublicJobDetailController);

// Melamar lowongan hanya untuk kandidat yang login, dengan upload CV.
publicJobRoutes.post(
  "/:id/apply",
  authMiddleware,
  authorizeRole("USER"),
  requireVerifiedEmail,
  cvUpload,
  applyJobController,
);

// Simpan lowongan hanya untuk kandidat yang login. Menyimpan lowongan berada
// di luar alur lamaran, jadi akun yang emailnya belum terverifikasi tetap boleh
// menyimpan lowongan.
publicJobRoutes.post(
  "/:id/save",
  authMiddleware,
  authorizeRole("USER"),
  publicJobController.saveJobController,
);
publicJobRoutes.delete(
  "/:id/save",
  authMiddleware,
  authorizeRole("USER"),
  publicJobController.unsaveJobController,
);
