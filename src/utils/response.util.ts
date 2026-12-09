// [BE] src/utils/response.util.ts
import { Response } from "express";

export type PaginationMeta = {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
};

export const buildPaginationMeta = (
  totalItems: number,
  page: number,
  limit: number
): PaginationMeta => ({
  page,
  limit,
  totalItems,
  totalPages: Math.max(1, Math.ceil(totalItems / limit)),
});

export const sendSuccess = <T>(
  res: Response,
  message: string,
  data?: T,
  status = 200
) => res.status(status).json({ success: true, message, data });

export const sendPaginated = <T>(
  res: Response,
  message: string,
  data: T[],
  meta: PaginationMeta
) => res.status(200).json({ success: true, message, data, meta });

export const sendError = (
  res: Response,
  message: string,
  status = 400,
  errors?: unknown
) => res.status(status).json({ success: false, message, errors });