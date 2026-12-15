import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import cookieParser from "cookie-parser";

import { companyReviewRoutes } from "./company_review/company.review.route.js";
import { globalError, notFoundError } from "./utils/errors.js";
import authRoutes from "./routes/auth.route.js";
import { verifyMailerConnection } from "./lib/mailer.js";
import { jobRoutes } from "./routes/job.routes.js";
import { wilayahRoutes } from "./routes/wilayah.routes.js";
import { preTestRoutes } from "./routes/preTest.routes.js";
import { skillAssessmentRoutes } from "./skill_assessments/skill.assessment.route.js";

dotenv.config();

const app = express();

// Middleware
app.use(
  cors({
    origin: process.env.FRONTEND_URL,
    credentials: true,
  }),
);
app.use(express.json());
app.use(cookieParser());

// Routes
app.use("/api/companies", companyReviewRoutes);
app.use("/auth", authRoutes);
app.use("/admin/jobs", jobRoutes);
app.use("/wilayah", wilayahRoutes);
app.use("/", preTestRoutes);
app.use("/api/developer/assessments", skillAssessmentRoutes);

// Verify mailer connection
verifyMailerConnection().catch((error) => {
  console.error("SMTP connection failed:", error);
});

// Error handling
app.use(notFoundError);
app.use(globalError);

const PORT = Number(process.env.PORT) || 8000;
app.listen(PORT);
