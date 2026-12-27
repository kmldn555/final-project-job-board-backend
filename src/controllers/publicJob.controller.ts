// [BE] src/controllers/publicJob.controller.ts
import type { NextFunction, Request, Response } from "express";
import { sendPaginated, sendSuccess } from "../utils/response.util.js";
import {
  publicJobQuerySchema,
  savedJobQuerySchema,
} from "../validators/publicJob.validator.js";
import * as publicJobService from "../services/publicJob.service.js";

export const listPublicJobsController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const query = publicJobQuerySchema.parse(req.query);
    const { items, meta } = await publicJobService.searchPublicJobsService(query);

    return sendPaginated(res, "Job postings fetched successfully", items, meta);
  } catch (error) {
    return next(error);
  }
};

export const getPublicJobDetailController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const job = await publicJobService.getPublicJobDetailService(
      String(req.params.id),
    );

    return sendSuccess(res, "Job detail fetched successfully", job);
  } catch (error) {
    return next(error);
  }
};

export const getPublicJobStatsController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const stats = await publicJobService.getPublicJobStatsService();

    return sendSuccess(res, "Job stats fetched successfully", stats);
  } catch (error) {
    return next(error);
  }
};

export const saveJobController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const result = await publicJobService.saveJobService(
      req.user!.userId,
      String(req.params.id),
    );

    return sendSuccess(res, "Job saved successfully", result, 201);
  } catch (error) {
    return next(error);
  }
};

export const unsaveJobController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const result = await publicJobService.unsaveJobService(
      req.user!.userId,
      String(req.params.id),
    );

    return sendSuccess(res, "Job removed from saved list", result);
  } catch (error) {
    return next(error);
  }
};

export const listSavedJobsController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const query = savedJobQuerySchema.parse(req.query);
    const { items, meta } = await publicJobService.listSavedJobsService(
      req.user!.userId,
      query,
    );

    return sendPaginated(res, "Saved jobs fetched successfully", items, meta);
  } catch (error) {
    return next(error);
  }
};

export const listSavedJobIdsController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const ids = await publicJobService.listSavedJobIdsService(
      req.user!.userId,
    );

    return sendSuccess(res, "Saved job ids fetched successfully", ids);
  } catch (error) {
    return next(error);
  }
};
