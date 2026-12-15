import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import {
  assessmentStatusSchema,
  createAssessmentDraftSchema,
  publishAssessmentSchema,
} from "../skill.assessment.validator.js";
import { ApiError } from "../../utils/api-error.js";

export const validateCreateAssessment = (
  req: Request,
  _res: Response,
  next: NextFunction,
) => {
  try {
    // 1. Validasi status
    const status = assessmentStatusSchema.parse(req.body.status);

    // 2. Pilih schema berdasarkan status
    const schema =
      status === "DRAFT"
        ? createAssessmentDraftSchema
        : publishAssessmentSchema;

    // 3. Validasi data assessment
    const validatedData = schema.parse(req.body);

    // 4. Validasi keberadaan badge image
    if (status === "PUBLISHED" && !req.file) {
      throw new ApiError("Badge image is required for publishing", 400);
    }

    // 5. Simpan data tervalidasi
    req.body = {
      ...validatedData,
      status,
    };

    next();
  } catch (error) {
    if (error instanceof ZodError) {
      const message = error.issues
        .map((issue) => `${issue.path.join(".")} : ${issue.message}`)
        .join(", ");

      next(new ApiError(message, 400));
      return;
    }

    next(error);
  }
};
