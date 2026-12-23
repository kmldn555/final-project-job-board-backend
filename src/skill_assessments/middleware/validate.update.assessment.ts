import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import {
  assessmentStatusSchema,
  updateAssessmentDraftSchema,
  updateAssessmentPublishSchema,
} from "../skill.assessment.validator.js";
import { ApiError } from "../../utils/api-error.js";

export const validateUpdateAssessment = (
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
        ? updateAssessmentDraftSchema
        : updateAssessmentPublishSchema;

    // 3. Validasi data assessment
    const validatedData = schema.parse(req.body);

    // 4. Simpan data tervalidasi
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
