import { Request, Response, NextFunction } from "express";
import { sendSuccess } from "../utils/response.util.js";
import {
  getDeveloperAnalyticsService,
  getWebsiteAnalyticsService,
} from "../services/analytics.service.js";

export const getWebsiteAnalyticsHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const data = await getWebsiteAnalyticsService(req.user!.userId);
    return sendSuccess(res, "Company recruitment analytics fetched successfully", data);
  } catch (err) {
    return next(err);
  }
};

export const getDeveloperAnalyticsHandler = async (
  _req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const data = await getDeveloperAnalyticsService();
    return sendSuccess(res, "Overall website analytics fetched successfully", data);
  } catch (err) {
    return next(err);
  }
};
