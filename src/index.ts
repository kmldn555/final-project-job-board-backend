import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import cookieParser from "cookie-parser";

import { companyReviewRoutes } from "./company_review/company.review.route.js";
import { globalError, notFoundError } from "./utils/errors.js";
import authRoutes from "./routes/auth.route.js";
import profileRoutes from "./routes/profile.route.js";
import companyRoutes from "./routes/company.route.js";
import { verifyMailerConnection } from "./lib/mailer.js";
import { jobRoutes } from "./routes/job.routes.js";
import { wilayahRoutes } from "./routes/wilayah.routes.js";
import { preTestRoutes } from "./routes/preTest.routes.js";
import { skillAssessmentRoutes } from "./skill_assessments/developer/skill.assessment.route.js";
import { applicantRoutes } from "./routes/applicant.routes.js";
import { userSkillAssessmentRoutes } from "./skill_assessments/user/skill.assessment.route.js";
import { interviewRoutes } from "./routes/interview.routes.js";
import { startInterviewReminderCron } from "./cron/interviewReminder.cron.js";
import { analyticsRoutes } from "./routes/analytics.routes.js";
import {
  publicCertificatesRoutes,
  userCertificatesRoutes,
} from "./skill_assessments/certificates/certificates.route.js";

dotenv.config();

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
app.use("/api/companies", companyReviewRoutes);
app.use("/auth", authRoutes);
app.use("/wilayah", wilayahRoutes);
app.use("/", preTestRoutes);
app.use("/api/developer/assessments", skillAssessmentRoutes);
app.use("/profile", profileRoutes);
app.use("/company", companyRoutes);
app.use("/admin", applicantRoutes);
app.use("/admin/jobs", jobRoutes);
app.use("/api/user", userSkillAssessmentRoutes);
app.use("/api/user", userCertificatesRoutes);
app.use("/api", publicCertificatesRoutes);
app.use("/admin/interviews", interviewRoutes);
app.use("/admin/analytics", analyticsRoutes);

startInterviewReminderCron();

// Verify mailer connection
verifyMailerConnection().catch((error) => {
  console.error("SMTP connection failed:", error);
});

// Error handling
app.use(notFoundError);
app.use(globalError);

const PORT = Number(process.env.PORT) || 8000;
app.listen(PORT);
