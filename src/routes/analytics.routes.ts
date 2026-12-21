// [BE] src/routes/analytics.routes.ts
import { Router } from "express";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { authorizeRole } from "../middlewares/role.middleware.js";
import { getWebsiteAnalyticsHandler } from "../controllers/analytics.controller.js";

export const analyticsRoutes = Router();

analyticsRoutes.get("/", authMiddleware, authorizeRole("ADMIN"), getWebsiteAnalyticsHandler);