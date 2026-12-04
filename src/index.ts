import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { globalError, notFoundError } from "./utils/errors.js";
import authRoutes from "./routes/auth.route.js";
import { verifyMailerConnection } from "./lib/mailer.js";
import cookieParser from "cookie-parser";

dotenv.config();

const PORT = 8000;

const app = express();

app.use(
  cors({
    origin: process.env.FRONTEND_URL,
    credentials: true,
  }),
);
app.use(express.json());
app.use(cookieParser());

// Routes
app.use("/auth", authRoutes);

verifyMailerConnection().catch((error) => {
  console.error("SMTP connection failed:", error);
});

app.use(notFoundError);
app.use(globalError);

app.listen(PORT, () => {
  console.log(`Server running on port : ${PORT}`);
});
