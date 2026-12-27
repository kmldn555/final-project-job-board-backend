// [BE] src/routes/publicCompany.routes.ts
import { Router } from "express";
import * as publicCompanyController from "../controllers/publicCompany.controller.js";

export const publicCompanyRoutes = Router();

// Direktori perusahaan bersifat publik.
publicCompanyRoutes.get("/", publicCompanyController.listPublicCompaniesController);
publicCompanyRoutes.get(
  "/:slug",
  publicCompanyController.getPublicCompanyDetailController,
);
