// [BE] src/routes/me.routes.ts
import { Router } from "express";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { authorizeRole } from "../middlewares/role.middleware.js";
import {
  listSavedJobIdsController,
  listSavedJobsController,
} from "../controllers/publicJob.controller.js";

export const meRoutes = Router();

// Data milik akun sendiri: wajib login sebagai kandidat.
meRoutes.use(authMiddleware, authorizeRole("USER"));

meRoutes.get("/saved-jobs/ids", listSavedJobIdsController);
meRoutes.get("/saved-jobs", listSavedJobsController);
