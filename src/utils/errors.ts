import { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { ApiError } from "./api-error.js";

export const globalError = (
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
) => {
  let status = 500;
  let message = "Something went wrong";

  if (err instanceof ApiError) {
    status = err.status;
    message = err.message;
  } else if (err instanceof ZodError) {
    status = 400;
    message = err.issues[0]?.message ?? "Data tidak valid";
  } else if (err instanceof Error) {
    message = err.message;
  }

  if (status >= 500) {
    console.error("Unexpected error:", err);
  }

  res.status(status).send({ message });
};

export const notFoundError = (_req: Request, res: Response) => {
  res.status(404).send({ message: "Route not found!" });
};
