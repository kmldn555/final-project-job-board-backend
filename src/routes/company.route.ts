import express from "express";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { authorizeRole } from "../middlewares/role.middleware.js";
import { validate } from "../middlewares/validator.middleware.js";
import { companyLogoUpload } from "../middlewares/upload.middleware.js";
import {
  getMyCompanyController,
  removeCompanyLogoController,
  updateMyCompanyController,
  uploadCompanyLogoController,
} from "../controllers/company.controller.js";
import { updateCompanyProfileSchema } from "../validations/company.validation.js";
import { RoleUser } from "../generated/prisma/enums.js";

const companyRoutes = express.Router();

// Hanya ADMIN yang boleh mengelola company profile miliknya sendiri.
companyRoutes.use(authMiddleware, authorizeRole(RoleUser.ADMIN));

companyRoutes.get("/profile", getMyCompanyController);
companyRoutes.patch(
  "/profile",
  validate(updateCompanyProfileSchema),
  updateMyCompanyController,
);
companyRoutes.post(
  "/profile/logo",
  companyLogoUpload,
  uploadCompanyLogoController,
);
companyRoutes.delete("/profile/logo", removeCompanyLogoController);

export default companyRoutes;
