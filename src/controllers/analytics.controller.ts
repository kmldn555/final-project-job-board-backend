// [BE] src/controllers/analytics.controller.ts
import { Request, Response, NextFunction } from "express";
import { sendSuccess } from "../utils/response.util.js";
import { getWebsiteAnalyticsService } from "../services/analytics.service.js";

export const getWebsiteAnalyticsHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const data = await getWebsiteAnalyticsService(req.user!.userId);
    return sendSuccess(res, "Recruitment analytics fetched successfully", data);
  } catch (err) {
    return next(err);
  }
};