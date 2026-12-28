import express from "express";

import {
  getUserAssessmentDetailController,
  getUserAssessmentHistoryController,
  getUserAssessmentResultController,
  getUserAssessmentsController,
  getUserAssessmentWorkspaceController,
  saveAssessmentAnswerController,
  startUserAssessmentController,
  submitAssessmentAttemptController,
} from "./skill.assessment.controller.js";
import {
  assessmentAttemptParamsSchema,
  getUserAssessmentDetailParamsSchema,
  getUserAssessmentHistoryQuerySchema,
  getUserAssessmentsQuerySchema,
  saveAssessmentAnswerBodySchema,
  saveAssessmentAnswerParamsSchema,
  submitAssessmentAttemptParamsSchema,
} from "./skill.assessment.validator.js";
import { authMiddleware } from "../../middlewares/auth.middleware.js";
import { authorizeRole } from "../../middlewares/role.middleware.js";
import { validate } from "../../middlewares/validation.fe.middleware.js";

export const userSkillAssessmentRoutes = express.Router();

userSkillAssessmentRoutes.use(authMiddleware, authorizeRole("USER"));

userSkillAssessmentRoutes.get(
  "/assessments",
  validate(getUserAssessmentsQuerySchema, "query"),
  getUserAssessmentsController,
);

// User Assessment Detail
userSkillAssessmentRoutes.get(
  "/assessments/:id",
  validate(getUserAssessmentDetailParamsSchema, "params"),
  getUserAssessmentDetailController,
);

// Start/Resume User Assessment
userSkillAssessmentRoutes.post(
  "/assessments/:id/start",
  validate(getUserAssessmentDetailParamsSchema, "params"),
  startUserAssessmentController,
);

// Get User Assessment Workspace
userSkillAssessmentRoutes.get(
  "/attempts/:attemptId/workspace",
  validate(assessmentAttemptParamsSchema, "params"),
  getUserAssessmentWorkspaceController,
);

// Save Assessment Answer
userSkillAssessmentRoutes.put(
  "/attempts/:attemptId/answers/:questionId",
  validate(saveAssessmentAnswerParamsSchema, "params"),
  validate(saveAssessmentAnswerBodySchema, "body"),
  saveAssessmentAnswerController,
);

// Submit Assessment Attempt
userSkillAssessmentRoutes.post(
  "/attempts/:attemptId/submit",
  validate(submitAssessmentAttemptParamsSchema, "params"),
  submitAssessmentAttemptController,
);

// Get User Assessment Result
userSkillAssessmentRoutes.get(
  "/attempts/:attemptId/result",
  validate(assessmentAttemptParamsSchema, "params"),
  getUserAssessmentResultController,
);

// Get User Assessment History
userSkillAssessmentRoutes.get(
  "/attempts",
  validate(getUserAssessmentHistoryQuerySchema, "query"),
  getUserAssessmentHistoryController,
);
