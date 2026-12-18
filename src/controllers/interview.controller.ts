// [BE] src/controllers/interview.controller.ts
import { Request, Response, NextFunction } from "express";
import { sendPaginated, sendSuccess } from "../utils/response.util.js";
import {
  createBatchInterviewsSchema,
  interviewListQuerySchema,
  updateInterviewSchema,
} from "../validators/interview.validator.js";
import * as interviewService from "../services/interview.service.js";

export const getInterviewsHandler = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const query = interviewListQuerySchema.parse(req.query);
    const { items, meta } = await interviewService.getCompanyInterviewsService(
      req.user!.userId,
      query
    );
    return sendPaginated(res, "Interview schedules fetched successfully", items, meta);
  } catch (err) {
    return next(err);
  }
};

export const getCandidatesHandler = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const candidates = await interviewService.getEligibleCandidatesService(req.user!.userId);
    return sendSuccess(res, "Eligible candidates fetched successfully", candidates);
  } catch (err) {
    return next(err);
  }
};

export const createBatchInterviewsHandler = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = createBatchInterviewsSchema.parse(req.body);
    const created = await interviewService.createBatchInterviewsService(req.user!.userId, body);
    return sendSuccess(res, "Interview schedules created and invitations sent", created, 201);
  } catch (err) {
    return next(err);
  }
};

export const updateInterviewHandler = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = updateInterviewSchema.parse(req.body);
    const updated = await interviewService.updateInterviewService(
      req.user!.userId,
      String(req.params.id),
      body
    );
    return sendSuccess(res, "Interview schedule updated successfully", updated);
  } catch (err) {
    return next(err);
  }
};

export const deleteInterviewHandler = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await interviewService.deleteInterviewService(req.user!.userId, String(req.params.id));
    return sendSuccess(res, "Interview schedule deleted successfully");
  } catch (err) {
    return next(err);
  }
};

export const triggerReminderHandler = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await interviewService.runHMinusOneRemindersService();
    return sendSuccess(res, "H-1 reminder check completed", result);
  } catch (err) {
    return next(err);
  }
};