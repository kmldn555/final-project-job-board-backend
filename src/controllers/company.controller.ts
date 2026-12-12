import { Request, Response } from "express";
import { ApiError } from "../utils/api-error.js";
import {
  getMyCompanyService,
  removeCompanyLogoService,
  updateMyCompanyService,
  uploadCompanyLogoService,
} from "../services/company.service.js";

const getUserId = (req: Request): bigint => {
  if (!req.user) {
    throw new ApiError("Authentication required", 401);
  }

  try {
    return BigInt(req.user.userId);
  } catch {
    throw new ApiError("Invalid authentication token", 401);
  }
};

export const getMyCompanyController = async (req: Request, res: Response) => {
  const result = await getMyCompanyService(getUserId(req));

  res.status(200).json(result);
};

export const updateMyCompanyController = async (
  req: Request,
  res: Response,
) => {
  const result = await updateMyCompanyService(getUserId(req), req.body);

  res.status(200).json(result);
};

export const uploadCompanyLogoController = async (
  req: Request,
  res: Response,
) => {
  const result = await uploadCompanyLogoService(getUserId(req), req.file);

  res.status(200).json(result);
};

export const removeCompanyLogoController = async (
  req: Request,
  res: Response,
) => {
  const result = await removeCompanyLogoService(getUserId(req));

  res.status(200).json(result);
};
