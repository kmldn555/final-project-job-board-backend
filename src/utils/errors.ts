import { NextFunction, Request, Response } from "express";
import { ApiError } from "./api-error.js";

export const globalError = (
  err: any,
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  let message = err.message || "Something went wrong";
  let status = err.status || 500;

  if (err.name === "ZodError") {
    message = err.errors[0].message;
    status = 400;
  }

  console.log("Unexpected error:", err);

  res.status(status).send({ message });
};

export const notFoundError = (req: Request, res: Response) => {
  res.status(404).send({ message: "Route not found!" });
};
