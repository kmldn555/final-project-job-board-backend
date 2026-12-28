import express from "express";
import {
  createCompanyReviewController,
  getAcceptedApplicationsController,
  getCompanyReviewsController,
  updateCompanyReviewController,
} from "./company.review.controller.js";
import { validate } from "../middlewares/validation.fe.middleware.js";
import {
  authMiddleware,
  requireVerifiedEmail,
} from "../middlewares/auth.middleware.js";
import { authorizeRole } from "../middlewares/role.middleware.js";
import { createCompanyReviewSchema, getCompanyReviewsQuerySchema } from "./company.review.validator.js";

export const companyReviewRoutes = express.Router();

// get job title for form (hanya kandidat pemilik lamaran yang diterima)
companyReviewRoutes.get(
  "/:slug/accepted-applications",
  authMiddleware,
  authorizeRole("USER"),
  requireVerifiedEmail,
  getAcceptedApplicationsController,
);

// create review
companyReviewRoutes.post(
  "/:slug/reviews",
  authMiddleware,
  authorizeRole("USER"),
  requireVerifiedEmail,
  validate(createCompanyReviewSchema),
  createCompanyReviewController,
);

// update review
companyReviewRoutes.patch(
  "/:slug/reviews/me",
  authMiddleware,
  authorizeRole("USER"),
  requireVerifiedEmail,
  validate(createCompanyReviewSchema),
  updateCompanyReviewController,
);

// get all review
companyReviewRoutes.get(
  "/:slug/reviews",
  validate(getCompanyReviewsQuerySchema, "query"),
  getCompanyReviewsController,
);
