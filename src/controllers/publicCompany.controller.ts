// [BE] src/controllers/publicCompany.controller.ts
import type { NextFunction, Request, Response } from "express";
import { sendPaginated, sendSuccess } from "../utils/response.util.js";
import { publicCompanyQuerySchema } from "../validators/publicJob.validator.js";
import * as publicCompanyService from "../services/publicCompany.service.js";

export const listPublicCompaniesController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const query = publicCompanyQuerySchema.parse(req.query);
    const { items, meta } =
      await publicCompanyService.listPublicCompaniesService(query);

    return sendPaginated(res, "Companies fetched successfully", items, meta);
  } catch (error) {
    return next(error);
  }
};

export const getPublicCompanyDetailController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const company = await publicCompanyService.getPublicCompanyDetailService(
      String(req.params.slug),
    );

    return sendSuccess(res, "Company detail fetched successfully", company);
  } catch (error) {
    return next(error);
  }
};
