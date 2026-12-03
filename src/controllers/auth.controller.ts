import { Request, Response } from "express";
import {
  registerService,
  loginService,
  verifyEmailService,
  resendVerificationService,
  googleLoginService,
  forgotPasswordService,
  resetPasswordService,
} from "../services/auth.service.js";

export const registerController = async (req: Request, res: Response) => {
  const result = await registerService(req.body);

  res.status(201).send(result);
};

export const loginController = async (req: Request, res: Response) => {
  const result = await loginService(req.body);
  res.status(200).send(result);
};
export const verifyEmailController = async (req: Request, res: Response) => {
  const result = await verifyEmailService(req.body.token);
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

  res.status(200).json(result);
};
export const forgotPasswordController = async (req: Request, res: Response) => {
  const result = await forgotPasswordService(req.body);

  res.status(200).json(result);
};
export const resetPasswordController = async (req: Request, res: Response) => {
  const result = await resetPasswordService(req.body);

  res.status(200).json(result);
};
