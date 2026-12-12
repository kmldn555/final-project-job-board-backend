// [BE] src/controllers/applicant.controller.ts
import { Request, Response, NextFunction } from "express";
import { sendPaginated, sendSuccess } from "../utils/response.util.js";
import {
  applicantListQuerySchema,
  updateApplicationStatusSchema,
} from "../validators/applicant.validator.js";
import * as applicantService from "../services/applicant.service.js";

export const getJobApplicantsHandler = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const query = applicantListQuerySchema.parse(req.query);
    const { items, meta } = await applicantService.getJobApplicantsService(
      req.user!.userId,
      String(req.params.jobId),
      query
    );
    return sendPaginated(res, "Applicants fetched successfully", items, meta);
  } catch (err) {
    return next(err);
  }
};

export const getApplicationDetailHandler = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const detail = await applicantService.getApplicationDetailService(
      req.user!.userId,
      String(req.params.id)
    );
    return sendSuccess(res, "Applicant detail fetched successfully", detail);
  } catch (err) {
    return next(err);
  }
};

export const updateApplicationStatusHandler = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = updateApplicationStatusSchema.parse(req.body);
    const updated = await applicantService.updateApplicationStatusService(
      req.user!.userId,
      String(req.params.id),
      body
    );
    return sendSuccess(res, "Application status updated successfully", updated);
  } catch (err) {
    return next(err);
  }
};