import express from "express";
import { authMiddleware } from "../../middlewares/auth.middleware.js";
import { authorizeRole } from "../../middlewares/role.middleware.js";
import { validate } from "../../middlewares/validation.fe.middleware.js";
import { getAssessmentsQuerySchema } from "./skill.assessment.validator.js";
import {
  createAssessmentController,
  deleteAssessmentController,
  getAssessmentDetailController,
  getAssessmentsController,
  updateAssessmentController,
} from "./skill.assessment.controller.js";
import { parseAssessmentQuestions } from "./middleware/parse.assessment.questions.middleware.js";
import { validateCreateAssessment } from "./middleware/validate.create.assessment.js";
import { uploadAssessmentBadge } from "../../middlewares/upload.middleware.js";
import { validateUpdateAssessment } from "./middleware/validate.update.assessment.js";

export const skillAssessmentRoutes = express.Router();

skillAssessmentRoutes.use(authMiddleware, authorizeRole("DEVELOPER"));

// get all skill assessments
skillAssessmentRoutes.get(
  "/",
  validate(getAssessmentsQuerySchema, "query"),
  getAssessmentsController,
);

// create skill assessment
skillAssessmentRoutes.post(
  "/",
  uploadAssessmentBadge.single("badgeFile"),
  parseAssessmentQuestions,
  validateCreateAssessment,
  createAssessmentController,
);

// fitur edit

// get spesific skill assessment
skillAssessmentRoutes.get("/:id", getAssessmentDetailController);

// update skill assessment
skillAssessmentRoutes.patch(
  "/:id",
  uploadAssessmentBadge.single("badgeFile"),
  parseAssessmentQuestions,
  validateUpdateAssessment,
  updateAssessmentController,
);

//fitur delete
skillAssessmentRoutes.delete("/:id", deleteAssessmentController);
