import express from "express";
import {
  registerController,
  loginController,
  verifyEmailController,
  resendVerificationController,
  googleLoginController,
  forgotPasswordController,
  resetPasswordController,
  refreshTokenController,
  logoutController,
} from "../controllers/auth.controller.js";
import { validate } from "../middlewares/validator.middleware.js";
import {
  registerSchema,
  loginSchema,
  verifyEmailSchema,
  resendVerificationSchema,
  googleLoginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from "../validations/auth.validation.js";

const authRoutes = express.Router();

authRoutes.post("/register", validate(registerSchema), registerController);
authRoutes.post("/login", validate(loginSchema), loginController);
authRoutes.post(
  "/verify-email",
  validate(verifyEmailSchema),
  verifyEmailController,
);
authRoutes.post(
  "/resend-verification",
  validate(resendVerificationSchema),
  resendVerificationController,
);
authRoutes.post("/google", validate(googleLoginSchema), googleLoginController);
authRoutes.post(
  "/forgot-password",
  validate(forgotPasswordSchema),
  forgotPasswordController,
);
authRoutes.post(
  "/reset-password",
  validate(resetPasswordSchema),
  resetPasswordController,
);
authRoutes.post("/refresh", refreshTokenController);
authRoutes.post("/logout", logoutController);
export default authRoutes;
