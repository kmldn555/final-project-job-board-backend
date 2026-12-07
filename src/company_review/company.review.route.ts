import express from "express";
import {
  createCompanyReviewController,
  getAcceptedApplicationsController,
  getCompanyReviewsController,
  updateCompanyReviewController,
} from "./company.review.controller.js";
import { validate } from "../middleware/validation.middleware.js";
import { createCompanyReviewSchema, getCompanyReviewsQuerySchema } from "./company.review.validator.js";

const companyReviewRoutes = express.Router();

// get job title for form
companyReviewRoutes.get(
  "/:slug/accepted-applications",
  getAcceptedApplicationsController,
);

// create review
companyReviewRoutes.post(
  "/:slug/reviews",
  validate(createCompanyReviewSchema),
  createCompanyReviewController,
);

// update review
companyReviewRoutes.patch(
  "/:slug/reviews/me",
  validate(createCompanyReviewSchema),
  updateCompanyReviewController,
);

// get all review
companyReviewRoutes.get(
  "/:slug/reviews",
  validate(getCompanyReviewsQuerySchema, "query"),
  getCompanyReviewsController,
);

export { companyReviewRoutes };
