import { Request, Response } from "express";

import {
  getUserAssessmentDetailService,
  getUserAssessmentHistoryService,
  getUserAssessmentResultService,
  getUserAssessmentsService,
  getUserAssessmentWorkspaceService,
  saveAssessmentAnswerService,
  startUserAssessmentService,
  submitAssessmentAttemptService,
} from "./skill.assessment.service.js";

import type {
  AssessmentAttemptParams,
  SaveAssessmentAnswerBody,
  SaveAssessmentAnswerParams,
  SubmitAssessmentAttemptParams,
  UserAssessmentDetailParams,
  UserAssessmentHistoryQueryParams,
  UserAssessmentQueryParams,
} from "./skill.assessment.validator.js";

// User Assessment Listing
export const getUserAssessmentsController = async (
  req: Request,
  res: Response,
) => {
  const query = res.locals.validatedQuery as UserAssessmentQueryParams;

  const result = await getUserAssessmentsService(query);

  res.status(200).json(result);
};

// User Assessment Detail
export const getUserAssessmentDetailController = async (
  req: Request,
  res: Response,
) => {
  const params = res.locals.validatedParams as UserAssessmentDetailParams;

  const id = BigInt(params.id);

  const result = await getUserAssessmentDetailService(id.toString());

  res.status(200).json(result);
};

// Start/Resume User Assessment
export const startUserAssessmentController = async (
  req: Request,
  res: Response,
) => {
  const params = res.locals.validatedParams as UserAssessmentDetailParams;
  const userId = req.user!.userId;

  const result = await startUserAssessmentService(params.id, userId);

  res.status(200).json({
    message:
      result.action === "START"
        ? "Assessment started successfully"
        : "Assessment resumed successfully",
    data: result,
  });
};

// Save Assessment Answer
export const saveAssessmentAnswerController = async (
  req: Request,
  res: Response,
) => {
  const params = res.locals.validatedParams as SaveAssessmentAnswerParams;
  const body = req.body as SaveAssessmentAnswerBody;
  const userId = req.user!.userId;

  const result = await saveAssessmentAnswerService(params, body, userId);

  res.status(200).json({
    message: "Answer saved successfully",
    data: result,
  });
};

// Submit Assessment Attempt
export const submitAssessmentAttemptController = async (
  req: Request,
  res: Response,
) => {
  const params = res.locals.validatedParams as SubmitAssessmentAttemptParams;
  const userId = req.user!.userId;

  const result = await submitAssessmentAttemptService(params, userId);

  res.status(200).json({
    message: "Assessment submitted successfully",
    data: result,
  });
};

// Get User Assessment History
export const getUserAssessmentHistoryController = async (
  req: Request,
  res: Response,
) => {
  // 1. Ambil query yang sudah divalidasi.
  const query = res.locals.validatedQuery as UserAssessmentHistoryQueryParams;

  // 2. Ambil ID user yang sedang login.
  const userId = req.user!.userId;

  // 3. Panggil service untuk mengambil riwayat assessment.
  const result = await getUserAssessmentHistoryService(query, userId);

  // 4. Kirim response.
  res.status(200).json(result);
};

// Get User Assessment Workspace
export const getUserAssessmentWorkspaceController = async (
  req: Request,
  res: Response,
) => {
  const params = res.locals.validatedParams as AssessmentAttemptParams;
  const userId = req.user!.userId;

  const result = await getUserAssessmentWorkspaceService(
    params.attemptId,
    userId,
  );

  res.status(200).json(result);
};

// Get User Assessment Result
export const getUserAssessmentResultController = async (
  req: Request,
  res: Response,
) => {
  const params = res.locals.validatedParams as AssessmentAttemptParams;
  const userId = req.user!.userId;

  const result = await getUserAssessmentResultService(params.attemptId, userId);

  res.status(200).json({
    message: "Assessment result retrieved successfully",
    data: result,
  });
};
