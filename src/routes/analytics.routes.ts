import { Router } from "express";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { authorizeRole } from "../middlewares/role.middleware.js";
import {
  getDeveloperAnalyticsHandler,
  getWebsiteAnalyticsHandler,
} from "../controllers/analytics.controller.js";

export const analyticsRoutes = Router();
analyticsRoutes.get("/", authMiddleware, authorizeRole("ADMIN"), getWebsiteAnalyticsHandler);

export const developerAnalyticsRoutes = Router();
developerAnalyticsRoutes.get(
  "/",
  authMiddleware,
  authorizeRole("DEVELOPER"),
  getDeveloperAnalyticsHandler
);
