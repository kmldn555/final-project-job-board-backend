import "dotenv/config";
import express, { Request, Response, NextFunction } from "express";
import { sendSuccess } from "./utils/response.util.js";
import { notFoundError, globalError } from "./utils/errors.js";
import { jobRoutes } from "./routes/job.routes.js";

(BigInt.prototype as unknown as { toJSON: () => string }).toJSON = function () {
  return this.toString();
};

export const app = express();

const corsMiddleware = (req: Request, res: Response, next: NextFunction) => {
  res.setHeader("Access-Control-Allow-Origin", process.env.CLIENT_URL || "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (req.method === "OPTIONS") return res.sendStatus(204);
  return next();
};

app.use(corsMiddleware);
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));

app.get("/api/health", (_req: Request, res: Response) =>
  sendSuccess(res, "API JobBoard.id Feature 2 siap digunakan", { status: "aktif" })
);

app.use("/api/admin/jobs", jobRoutes);

app.use(notFoundError);
app.use(globalError);

const PORT = Number(process.env.PORT) || 8000;
app.listen(PORT);