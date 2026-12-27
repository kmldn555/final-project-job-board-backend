import type { NextFunction, Request, Response } from "express";
import { sendPaginated, sendSuccess } from "../utils/response.util.js";
import {
  applyJobSchema,
  myApplicationsQuerySchema,
} from "../validators/application.validator.js";
import * as applicationService from "../services/application.service.js";

export const applyJobController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const body = applyJobSchema.parse(req.body);
    const data = await applicationService.applyToJobService(
      req.user!.userId,
      String(req.params.id),
      body.expectedSalary,
      req.file,
    );
    const message =
      data.status === "PENDING_TEST"
        ? "Lamaran tersimpan. Silakan selesaikan pre-selection test."
        : "Lamaran berhasil dikirim.";

    return sendSuccess(res, message, data, 201);
  } catch (error) {
    return next(error);
  }
};

export const listMyApplicationsController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const query = myApplicationsQuerySchema.parse(req.query);
    const { items, meta } = await applicationService.listMyApplicationsService(
      req.user!.userId,
      query,
    );

    return sendPaginated(
      res,
      "Applications fetched successfully",
      items,
      meta,
    );
  } catch (error) {
    return next(error);
  }
};

export const getMyApplicationDetailController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const data = await applicationService.getMyApplicationDetailService(
      req.user!.userId,
      String(req.params.id),
    );

    return sendSuccess(res, "Application detail fetched successfully", data);
  } catch (error) {
    return next(error);
  }
};

export const getMyApplicationForJobController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const data = await applicationService.getMyApplicationForJobService(
      req.user!.userId,
      String(req.params.jobId),
    );

    return sendSuccess(res, "Application status fetched successfully", data);
  } catch (error) {
    return next(error);
  }
};

export const withdrawMyApplicationController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const data = await applicationService.withdrawMyApplicationService(
      req.user!.userId,
      String(req.params.id),
    );

    return sendSuccess(res, "Lamaran berhasil ditarik", data);
  } catch (error) {
    return next(error);
  }
};
