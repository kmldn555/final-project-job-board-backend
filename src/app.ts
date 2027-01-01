import "dotenv/config";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";

import { companyReviewRoutes } from "./company_review/company.review.route.js";
import { globalError, notFoundError } from "./utils/errors.js";
import authRoutes from "./routes/auth.route.js";
import profileRoutes from "./routes/profile.route.js";
import companyRoutes from "./routes/company.route.js";
import { jobRoutes } from "./routes/job.routes.js";
import { wilayahRoutes } from "./routes/wilayah.routes.js";
import { preTestRoutes } from "./routes/preTest.routes.js";
import { applicantRoutes } from "./routes/applicant.routes.js";
import { publicJobRoutes } from "./routes/publicJob.routes.js";
import { publicCompanyRoutes } from "./routes/publicCompany.routes.js";
import { meRoutes } from "./routes/me.routes.js";

import { interviewRoutes } from "./routes/interview.routes.js";
import {
  analyticsRoutes,
  developerAnalyticsRoutes,
} from "./routes/analytics.routes.js";
import { skillAssessmentRoutes } from "./skill_assessments/developer/skill.assessment.route.js";
import {
  publicCertificatesRoutes,
  userCertificatesRoutes,
} from "./skill_assessments/certificates/certificates.route.js";
import { userSkillAssessmentRoutes } from "./skill_assessments/user/skill.assessment.route.js";

export const createApp = () => {
  const app = express();

  // Middleware
  app.use(
    cors({
      origin: process.env.FRONTEND_URL,
      credentials: true,
    }),
  );
  app.use(express.json({ limit: "2mb" }));
  app.use(cookieParser());

  // Routes
  app.use("/jobs", publicJobRoutes);
  app.use("/me", meRoutes);
  app.use("/api/companies", publicCompanyRoutes);
  app.use("/api/companies", companyReviewRoutes);
  app.use("/auth", authRoutes);
  app.use("/wilayah", wilayahRoutes);
  app.use("/", preTestRoutes);
  app.use("/api/developer/assessments", skillAssessmentRoutes);
  app.use("/profile", profileRoutes);
  app.use("/company", companyRoutes);
  app.use("/admin", applicantRoutes);
  app.use("/admin/jobs", jobRoutes);
  app.use("/admin/interviews", interviewRoutes);
  app.use("/admin/analytics", analyticsRoutes);
  app.use("/developer/analytics", developerAnalyticsRoutes);
  app.use("/api/user", userCertificatesRoutes);
  app.use("/api", publicCertificatesRoutes);
  app.use("/api/user", userSkillAssessmentRoutes);

  // Error handling
  app.use(notFoundError);
  app.use(globalError);

  return app;
};

export const app = createApp();
