import jwt from "jsonwebtoken";

import { generateToken, hashToken } from "./token.js";
import { prisma } from "../lib/prisma.js";

type AuthUser = {
  id: bigint;
  email: string;
  role: "USER" | "ADMIN" | "DEVELOPER";
};

export const createAuthSession = async (user: AuthUser) => {
  const jwtSecret = process.env.JWT_SECRET;

  if (!jwtSecret) {
    throw new Error("JWT_SECRET belum dikonfigurasi");
  }

  // Access Token berlaku 15 menit
  const accessToken = jwt.sign(
    {
      userId: user.id.toString(),
      role: user.role,
      email: user.email,
    },
    jwtSecret,
    { expiresIn: "15m" },
  );

  // Refresh Token berlaku 7 hari
  const refreshToken = generateToken();
  const tokenHash = hashToken(refreshToken);

  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  // Bersihkan token kedaluwarsa user agar tabel user_tokens tidak membengkak.
  await prisma.userToken.deleteMany({
    where: {
      userId: user.id,
      expiresAt: { lt: new Date() },
    },
  });

  // Simpan hash Refresh Token ke database
  await prisma.userToken.create({
    data: {
      userId: user.id,
      tokenHash,
      type: "REFRESH_TOKEN",
      expiresAt,
    },
  });

  return {
    accessToken,
    refreshToken,
  };
};
