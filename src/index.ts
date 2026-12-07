import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import cookieParser from "cookie-parser";

import { companyReviewRoutes } from "./company_review/company.review.route.js";
import { globalError, notFoundError } from "./utils/errors.js";
import authRoutes from "./routes/auth.route.js";
import { verifyMailerConnection } from "./lib/mailer.js";

dotenv.config();

const PORT = 8000;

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

// Verify mailer connection
verifyMailerConnection().catch((error) => {
  console.error("SMTP connection failed:", error);
});

// Error handling
app.use(notFoundError);
app.use(globalError);

app.listen(PORT, () => {
  console.log(`Server running on port : ${PORT}`);
});
