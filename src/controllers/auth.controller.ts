import { Request, Response } from "express";
import {
  registerService,
  loginService,
  verifyEmailService,
  resendVerificationService,
  googleLoginService,
  forgotPasswordService,
  resetPasswordService,
  refreshTokenService,
  logoutService,
  changePasswordService,
} from "../services/auth.service.js";
import {
  clearRefreshTokenCookie,
  setRefreshTokenCookie,
} from "../utils/cookie.js";
import { ApiError } from "../utils/api-error.js";

export const registerController = async (req: Request, res: Response) => {
  const result = await registerService(req.body);

  res.status(201).send(result);
};

export const loginController = async (req: Request, res: Response) => {
  const result = await loginService(req.body);
  const { refreshToken, ...response } = result;

  setRefreshTokenCookie(res, refreshToken);

  res.status(200).send(response);
};
export const verifyEmailController = async (req: Request, res: Response) => {
  const result = await verifyEmailService(req.body.token);

  // Semua refresh token sudah dicabut setelah verifikasi, hapus cookie sesi
  // saat ini agar pengguna diminta login kembali.
  clearRefreshTokenCookie(res);

  res.status(200).send(result);
};
export const resendVerificationController = async (
  req: Request,
  res: Response,
) => {
  const result = await resendVerificationService(req.body.email);

  res.status(200).send(result);
};
export const googleLoginController = async (req: Request, res: Response) => {
  const result = await googleLoginService(req.body);

  const { refreshToken, ...response } = result;

  setRefreshTokenCookie(res, refreshToken);

  res.status(200).json(response);
};
export const forgotPasswordController = async (req: Request, res: Response) => {
  const result = await forgotPasswordService(req.body);

  res.status(200).json(result);
};
export const resetPasswordController = async (req: Request, res: Response) => {
  const result = await resetPasswordService(req.body);

  res.status(200).json(result);
};
export const refreshTokenController = async (req: Request, res: Response) => {
  const refreshToken = req.cookies?.refreshToken;

  const result = await refreshTokenService(refreshToken);

  const { refreshToken: newRefreshToken, ...response } = result;

  setRefreshTokenCookie(res, newRefreshToken);

  res.status(200).json(response);
};

export const logoutController = async (req: Request, res: Response) => {
  const refreshToken = req.cookies?.refreshToken;

  const result = await logoutService(refreshToken);

  // Hapus Refresh Token dari browser
  clearRefreshTokenCookie(res);

  res.status(200).json(result);
};

export const changePasswordController = async (
  req: Request,
  res: Response,
) => {
  if (!req.user) {
    throw new ApiError("Authentication required", 401);
  }

  const result = await changePasswordService(
    BigInt(req.user.userId),
    req.body,
  );

  // Semua refresh token sudah dicabut, hapus cookie sesi saat ini.
  clearRefreshTokenCookie(res);

  res.status(200).json(result);
};
