// [BE] src/routes/job.routes.ts

import { Router } from "express";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { authorizeRole } from "../middlewares/role.middleware.js";

import {
  jobListQuerySchema,
  upsertJobSchema,
} from "../validators/job.validator.js";
import * as jobController from "../controllers/job.controller.js";
import { validate } from "../middlewares/validation.fe.middleware.js";
import { uploadBanner } from "../middlewares/upload.middleware.js";

export const jobRoutes = Router();

jobRoutes.use(authMiddleware, authorizeRole("ADMIN"));

jobRoutes.get(
  "/",
  validate(jobListQuerySchema, "query"),
  jobController.getJobsHandler,
);
jobRoutes.get("/:id", jobController.getJobDetailHandler);
jobRoutes.post(
  "/",
  uploadBanner.single("banner"),
  validate(upsertJobSchema, "body"),
  jobController.createJobHandler,
);
jobRoutes.put(
  "/:id",
  uploadBanner.single("banner"),
  validate(upsertJobSchema, "body"),
  jobController.updateJobHandler,
);
jobRoutes.patch("/:id/publish", jobController.togglePublishHandler);
jobRoutes.delete("/:id", jobController.deleteJobHandler);
