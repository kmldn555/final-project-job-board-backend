import type { NextFunction, Request, Response } from "express";
import { ApiError } from "../../../utils/api-error.js";



export const parseAssessmentQuestions = (
  req: Request,
  _res: Response,
  next: NextFunction,
) => {
  try {
    if (typeof req.body.questions === "string") {
      req.body.questions = JSON.parse(req.body.questions);
    }

    next();
  } catch {
    next(new ApiError("Invalid questions JSON format", 400));
  }
};