// [BE] src/routes/interview.routes.ts
import { Router } from "express";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { authorizeRole } from "../middlewares/role.middleware.js";
import * as interviewController from "../controllers/interview.controller.js";

export const interviewRoutes = Router();

interviewRoutes.use(authMiddleware, authorizeRole("ADMIN"));

interviewRoutes.get("/", interviewController.getInterviewsHandler);
interviewRoutes.get("/candidates", interviewController.getCandidatesHandler);
interviewRoutes.post("/", interviewController.createBatchInterviewsHandler);
interviewRoutes.post("/trigger-reminder", interviewController.triggerReminderHandler);
interviewRoutes.put("/:id", interviewController.updateInterviewHandler);
interviewRoutes.delete("/:id", interviewController.deleteInterviewHandler);