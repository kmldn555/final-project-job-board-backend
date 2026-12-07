import { Request, Response } from "express";
import {
  createCompanyReviewService,
  getAcceptedApplicationsService,
  getCompanyReviewsService,
  updateCompanyReviewService,
} from "./company.review.service.js";
import { CompanyReviewQueryParams } from "./company.review.validator.js";

// menampilkan pilihan job title
export const getAcceptedApplicationsController = async (
  req: Request,
  res: Response,
) => {
  const companySlug = String(req.params.slug);

  // Temporary user ID for testing
  const userId = 1n;

  const result = await getAcceptedApplicationsService(companySlug, userId);

  res.status(200).send(result);
};

//membuat company review
export const createCompanyReviewController = async (
  req: Request,
  res: Response,
) => {
  const companySlug = String(req.params.slug);

  // Temporary user ID for testing
  const userId = 3n;

  const result = await createCompanyReviewService(
    companySlug,
    userId,
    req.body,
  );

  res.status(201).send(result);
};

export const updateCompanyReviewController = async (
  req: Request,
  res: Response,
) => {
  const companySlug = String(req.params.slug);

  // Temporary user ID for testing
  const userId = 1n;

  const result = await updateCompanyReviewService(
    companySlug,
    userId,
    req.body,
  );

  res.status(200).send(result);
};

export const getCompanyReviewsController = async (
  req: Request,
  res: Response,
) => {
  const companySlug = String(req.params.slug);

  const query = res.locals.validatedQuery as CompanyReviewQueryParams;

  const result = await getCompanyReviewsService(companySlug, query);

  res.status(200).send(result);
};
