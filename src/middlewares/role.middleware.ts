import { NextFunction, Request, Response } from "express";
import { RoleUser } from "../generated/prisma/enums.js";
import { ApiError } from "../utils/api-error.js";

export const authorizeRole = (...allowedRoles: RoleUser[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    // Pastikan user sudah melewati authentication middleware
    if (!req.user) {
      throw new ApiError("Authentication required", 401);
    }

    // Periksa apakah role user memiliki izin
    if (!allowedRoles.includes(req.user.role)) {
      throw new ApiError(
        "You do not have permission to access this resource",
        403,
      );
    }

    next();
  };
};
