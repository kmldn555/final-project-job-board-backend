// [BE] src/routes/job.routes.ts
import { Router } from "express";
import { uploadBanner } from "../middlewares/upload.middleware.js";
import { validateRequest } from "../middlewares/validate.middleware.js";
import { jobListQuerySchema, upsertJobSchema } from "../validators/job.validator.js";
import * as jobController from "../controllers/job.controller.js";
// import { verifyToken, requireCompanyAdmin } from "../middlewares/auth.middleware.js";

export const jobRoutes = Router();

// jobRoutes.use(verifyToken, requireCompanyAdmin);

jobRoutes.get("/", validateRequest(jobListQuerySchema, "query"), jobController.getJobsHandler);
jobRoutes.get("/:id", jobController.getJobDetailHandler);
jobRoutes.post("/", uploadBanner.single("banner"), validateRequest(upsertJobSchema, "body"), jobController.createJobHandler);
jobRoutes.put("/:id", uploadBanner.single("banner"), validateRequest(upsertJobSchema, "body"), jobController.updateJobHandler);
jobRoutes.patch("/:id/publish", jobController.togglePublishHandler);
jobRoutes.delete("/:id", jobController.deleteJobHandler);