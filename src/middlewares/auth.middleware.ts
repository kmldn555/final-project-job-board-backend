import { Request, Response, NextFunction } from "express";
import jwt, { JwtPayload } from "jsonwebtoken";
import { ApiError } from "../utils/api-error.js";

interface AuthPayload extends JwtPayload {
  userId: string;
  role: "USER" | "ADMIN" | "DEVELOPER";
  email: string;
}

// Menambahkan properti user pada Express Request
declare global {
  namespace Express {
    interface Request {
      user?: AuthPayload;
    }
  }
}

export const authMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  // 1. Ambil Authorization header
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new ApiError("Authentication required", 401);
  }

  // 2. Ambil token
  const token = authHeader.split(" ")[1];

  if (!token) {
    throw new ApiError("Authentication required", 401);
  }

  // 3. Ambil JWT secret
  const jwtSecret = process.env.JWT_SECRET;

  if (!jwtSecret) {
    throw new Error("JWT_SECRET belum dikonfigurasi");
  }

  try {
    // 4. Verifikasi token
    const decoded = jwt.verify(token, jwtSecret);

    // 5. Pastikan payload sesuai
    if (
      typeof decoded === "string" ||
      typeof decoded.userId !== "string" ||
      !["USER", "ADMIN", "DEVELOPER"].includes(decoded.role as string) ||
      typeof decoded.email !== "string"
    ) {
      throw new ApiError("Invalid authentication token", 401);
    }

    // 6. Simpan informasi user ke request
    req.user = decoded as AuthPayload;

    // 7. Lanjutkan ke middleware/controller berikutnya
    next();
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }

    throw new ApiError("Invalid or expired token", 401);
  }
};
