// [BE] src/controllers/job.controller.ts
import { Request, Response, NextFunction } from "express";
import { sendPaginated, sendSuccess } from "../utils/response.util.js";
import { jobListQuerySchema, JobListQuery, UpsertJobInput, upsertJobSchema } from "../validators/job.validator.js";
import * as jobService from "../services/job.service.js";

export const getJobsHandler = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const query = jobListQuerySchema.parse(req.query);
    const { items, meta } = await jobService.getCompanyJobsService(req.user!.userId, query);
    return sendPaginated(res, "Job postings fetched successfully", items, meta);
  } catch (err) {
    return next(err);
  }
};

export const getJobDetailHandler = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const job = await jobService.getJobDetailService(req.user!.userId, String(req.params.id));
    return sendSuccess(res, "Job detail fetched successfully", job);
  } catch (err) {
    return next(err);
  }
};

export const createJobHandler = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = upsertJobSchema.parse(req.body);
    const job = await jobService.createJobService(req.user!.userId, body, req.file);
    return sendSuccess(res, "Job posting created successfully", job, 201);
  } catch (err) {
    return next(err);
  }
};

export const updateJobHandler = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = upsertJobSchema.parse(req.body);
    const job = await jobService.updateJobService(req.user!.userId, String(req.params.id), body, req.file);
    return sendSuccess(res, "Job posting updated successfully", job);
  } catch (err) {
    return next(err);
  }
};

export const togglePublishHandler = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const job = await jobService.togglePublishJobService(req.user!.userId, String(req.params.id));
    const statusText = job.isPublished ? "published" : "moved to draft";
    return sendSuccess(res, `Job posting ${statusText} successfully`, job);
  } catch (err) {
    return next(err);
  }
};

export const deleteJobHandler = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await jobService.deleteJobService(req.user!.userId, String(req.params.id));
    return sendSuccess(res, "Job posting deleted successfully");
  } catch (err) {
    return next(err);
  }
};