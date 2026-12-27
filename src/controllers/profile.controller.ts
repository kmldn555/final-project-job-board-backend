import { Request, Response } from "express";
import { clearRefreshTokenCookie } from "../utils/cookie.js";
import { ApiError } from "../utils/api-error.js";
import {
  deleteMyAccountService,
  getMyProfileService,
  removeProfilePhotoService,
  updateMyProfileService,
  uploadProfilePhotoService,
} from "../services/profile.service.js";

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

export const getMyProfileController = async (req: Request, res: Response) => {
  const result = await getMyProfileService(getUserId(req));

  res.status(200).json(result);
};

export const updateMyProfileController = async (
  req: Request,
  res: Response,
) => {
  const result = await updateMyProfileService(getUserId(req), req.body);

  res.status(200).json(result);
};

export const uploadProfilePhotoController = async (
  req: Request,
  res: Response,
) => {
  const result = await uploadProfilePhotoService(getUserId(req), req.file);

  res.status(200).json(result);
};

export const removeProfilePhotoController = async (
  req: Request,
  res: Response,
) => {
  const result = await removeProfilePhotoService(getUserId(req));

  res.status(200).json(result);
};

export const deleteMyAccountController = async (
  req: Request,
  res: Response,
) => {
  const result = await deleteMyAccountService(getUserId(req));

  // Semua refresh token sudah dicabut saat soft delete, hapus cookie sesi
  // saat ini agar browser tidak menyimpan sesi akun yang sudah dihapus.
  clearRefreshTokenCookie(res);

  res.status(200).json(result);
};
