// [BE] src/routes/publicJob.routes.ts
import { Router } from "express";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { authorizeRole } from "../middlewares/role.middleware.js";
import * as publicJobController from "../controllers/publicJob.controller.js";

export const publicJobRoutes = Router();

// Endpoint publik: kandidat dan guest boleh melihat lowongan.
publicJobRoutes.get("/", publicJobController.listPublicJobsController);
publicJobRoutes.get("/stats", publicJobController.getPublicJobStatsController);
publicJobRoutes.get("/:id", publicJobController.getPublicJobDetailController);

// Simpan lowongan hanya untuk kandidat yang login.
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
