import { Request, Response, NextFunction } from "express";
import jwt, { JwtPayload } from "jsonwebtoken";
import { prisma } from "../lib/prisma.js";
import { ApiError } from "../utils/api-error.js";

interface AuthPayload extends JwtPayload {
  userId: string;
  role: "USER" | "ADMIN" | "DEVELOPER";
  email: string;
  isEmailVerified: boolean;
}

// Menambahkan properti user pada Express Request
declare global {
  namespace Express {
    interface Request {
      user?: AuthPayload;
    }
  }
}

export const authMiddleware = async (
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

  // 4. Verifikasi token
  let decoded: string | JwtPayload;

  try {
    decoded = jwt.verify(token, jwtSecret);
  } catch {
    throw new ApiError("Invalid or expired token", 401);
  }

  // 5. Pastikan payload sesuai
  if (
    typeof decoded === "string" ||
    typeof decoded.userId !== "string" ||
    !/^[1-9]\d*$/.test(decoded.userId) ||
    !["USER", "ADMIN", "DEVELOPER"].includes(decoded.role as string) ||
    typeof decoded.email !== "string"
  ) {
    throw new ApiError("Invalid authentication token", 401);
  }

  // 6. Cocokkan sesi dengan kondisi akun terkini di database.
  // Ini memastikan akun nonaktif/terhapus tidak bisa memakai token lama,
  // role mengikuti database, dan status verifikasi email selalu terbaru
  // (misalnya setelah pengguna mengganti email).
  let userId: bigint;
  try {
    userId = BigInt(decoded.userId);
  } catch {
    throw new ApiError("Invalid authentication token", 401);
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      role: true,
      status: true,
      isEmailVerified: true,
      deletedAt: true,
    },
  });

  if (!user || user.deletedAt) {
    throw new ApiError("Sesi tidak valid. Silakan login kembali.", 401);
  }

  if (user.status !== "ACTIVE") {
    throw new ApiError("Akun tidak aktif", 403);
  }

  if (user.role !== decoded.role) {
    throw new ApiError("Sesi tidak valid. Silakan login kembali.", 401);
  }

  // 7. Simpan informasi user terbaru ke request
  req.user = {
    userId: user.id.toString(),
    role: user.role,
    email: user.email,
    isEmailVerified: user.isEmailVerified,
  };

  // 8. Lanjutkan ke middleware/controller berikutnya
  next();
};

export const requireVerifiedEmail = (
  req: Request,
  _res: Response,
  next: NextFunction,
) => {
  if (!req.user) {
    throw new ApiError("Authentication required", 401);
  }

  if (!req.user.isEmailVerified) {
    throw new ApiError(
      "Email belum diverifikasi. Verifikasi email terlebih dahulu sebelum menggunakan fitur ini.",
      403,
      "EMAIL_NOT_VERIFIED",
    );
  }

  next();
};
