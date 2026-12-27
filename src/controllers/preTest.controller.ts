// [BE] src/controllers/preTest.controller.ts
import { Request, Response, NextFunction } from "express";
import { sendSuccess } from "../utils/response.util.js";
import { savePreTestSchema, submitPreTestSchema } from "../validators/preTest.validator.js";
import * as preTestService from "../services/preTest.service.js";

export const getAdminPreTestHandler = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await preTestService.getAdminPreTestService(
      req.user!.userId,
      String(req.params.jobId)
    );
    return sendSuccess(res, "Pre-selection test fetched successfully", result);
  } catch (err) {
    return next(err);
  }
};

export const saveAdminPreTestHandler = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = savePreTestSchema.parse(req.body);
    const result = await preTestService.saveAdminPreTestService(
      req.user!.userId,
      String(req.params.jobId),
      body
    );
    return sendSuccess(res, "25 pre-selection questions saved successfully", result);
  } catch (err) {
    return next(err);
  }
};

export const getApplicantPreTestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const result = await preTestService.getApplicantPreTestService(
      String(req.params.jobId)
    );
    return sendSuccess(res, "Test questions loaded successfully", result);
  } catch (err) {
    return next(err);
  }
};

export const submitApplicantPreTestHandler = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = submitPreTestSchema.parse(req.body);
    const result = await preTestService.submitApplicantPreTestService(
      req.user!.userId,
      String(req.params.jobId),
      body
    );
    return sendSuccess(res, "Test answers submitted and graded successfully", result);
  } catch (err) {
    return next(err);
  }
};

export const deleteAdminPreTestHandler = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await preTestService.deleteAdminPreTestService(req.user!.userId, String(req.params.jobId));
    return sendSuccess(res, "Pre-selection test deleted successfully");
  } catch (err) {
    return next(err);
  }
};