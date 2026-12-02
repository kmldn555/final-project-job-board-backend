import argon2 from "argon2";
import jwt from "jsonwebtoken";
import { prisma } from "../lib/prisma.js";
import type {
  LoginInput,
  RegisterInput,
} from "../validations/auth.validation.js";
import { randomBytes } from "node:crypto";
import { ApiError } from "../utils/api-error.js";
import { generateToken, hashToken } from "../utils/token.js";
import { sendEmail } from "../lib/mailer.js";
import { verificationEmailTemplate } from "../utils/email-template.js";

const createCompanySlug = (companyName: string) => {
  const baseSlug = companyName
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  const uniqueSuffix = randomBytes(3).toString("hex");

  return `${baseSlug}-${uniqueSuffix}`;
};
export const registerService = async (body: RegisterInput) => {
  const email = body.email.trim().toLowerCase();

  // Cek apakah email sudah terdaftar
  const existingUser = await prisma.user.findUnique({
    where: { email },
  });

  if (existingUser) {
    throw new ApiError("Email sudah terdaftar", 409);
  }

  const hashedPassword = await argon2.hash(body.password);

  if (body.role === "USER") {
    const user = await prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        fullName: body.fullName,
        role: "USER",
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        isEmailVerified: true,
        createdAt: true,
      },
    });
    const verificationEmailSent = await sendVerificationEmail(
      user.id,
      user.email,
    );
    return {
      message: "User registration successful",
      verificationEmailSent,
      user: {
        ...user,
        id: user.id.toString(),
      },
    };
  }

  if (body.role === "ADMIN") {
    // Transaction untuk membuat User dan Company sekaligus
    const user = await prisma.$transaction(async (tx) => {
      const newUser = await tx.user.create({
        data: {
          email,
          password: hashedPassword,
          role: "ADMIN",
          phone: body.phone,
        },
        select: {
          id: true,
          email: true,
          role: true,
          isEmailVerified: true,
          createdAt: true,
        },
      });

      const company = await tx.company.create({
        data: {
          adminId: newUser.id,
          name: body.companyName,
          email,
          phone: body.phone,
          slug: createCompanySlug(body.companyName),
        },
        select: {
          id: true,
          name: true,
          email: true,
          slug: true,
          phone: true,
        },
      });

      return { newUser, company };
    });
    const verificationEmailSent = await sendVerificationEmail(
      user.newUser.id,
      user.newUser.email,
    );
    return {
      message: "Admin registration successful",
      verificationEmailSent,
      user: { ...user.newUser, id: user.newUser.id.toString() },
      company: { ...user.company, id: user.company.id.toString() },
    };
  }
};

export const loginService = async (body: LoginInput) => {
  const email = body.email.trim().toLowerCase();

  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      fullName: true,
      email: true,
      password: true,
      role: true,
      status: true,
      isEmailVerified: true,
    },
  });

  if (!user || !user.password) {
    throw new ApiError("Email atau password salah", 401);
  }

  // Verifikasi password
  const isPasswordValid = await argon2.verify(user.password, body.password);

  if (!isPasswordValid) {
    throw new ApiError("Email atau password salah", 401);
  }
  if (user.status !== "ACTIVE") {
    throw new ApiError("Akun tidak aktif", 403);
  }

  // Generate JWT
  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret) {
    throw new Error("JWT_SECRET belum dikonfigurasi");
  }
  const token = jwt.sign(
    {
      userId: user.id.toString(),
      role: user.role,
      email: user.email,
    },
    jwtSecret,
    { expiresIn: "1d" },
  );

  return {
    message: "Login successful",
    token,
    user: {
      id: user.id.toString(),
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      isEmailVerified: user.isEmailVerified,
    },
  };
};

const sendVerificationEmail = async (
  userId: bigint,
  email: string,
): Promise<boolean> => {
  const verificationToken = generateToken();
  const tokenHash = hashToken(verificationToken);

  const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

  await prisma.$transaction([
    prisma.userToken.updateMany({
      where: {
        userId,
        type: "EMAIL_VERIFICATION",
        usedAt: null,
      },
      data: {
        usedAt: new Date(),
      },
    }),
    prisma.userToken.create({
      data: {
        userId,
        tokenHash,
        type: "EMAIL_VERIFICATION",
        expiresAt,
      },
    }),
  ]);

  const frontendUrl = process.env.FRONTEND_URL;

  if (!frontendUrl) {
    throw new Error("FRONTEND_URL belum dikonfigurasi");
  }

  const verificationUrl = `${frontendUrl}/verify-email?token=${verificationToken}`;

  try {
    await sendEmail({
      to: email,
      subject: "Verify Your Job Board Account",
      html: verificationEmailTemplate(verificationUrl),
    });

    return true;
  } catch (error) {
    // Invalidasi token jika email gagal dikirim
    await prisma.userToken.updateMany({
      where: {
        tokenHash,
        usedAt: null,
      },
      data: {
        usedAt: new Date(),
      },
    });

    console.error("Failed to send verification email:", error);

    return false;
  }
};

export const verifyEmailService = async (token: string) => {
  const tokenHash = hashToken(token);

  const userToken = await prisma.userToken.findUnique({
    where: { tokenHash },
    include: { user: true },
  });
  if (!userToken || userToken.type !== "EMAIL_VERIFICATION") {
    throw new ApiError("invalid verification token", 400);
  }
  if (userToken.usedAt) {
    throw new ApiError("Verification token has already been used", 400);
  }
  if (userToken.expiresAt < new Date()) {
    throw new ApiError("Verification token has expired", 400);
  }
  if (userToken.user.isEmailVerified) {
    throw new ApiError("Email is already verified", 400);
  }
  await prisma.$transaction([
    prisma.user.update({
      where: {
        id: userToken.userId,
      },
      data: {
        isEmailVerified: true,
      },
    }),
    prisma.userToken.update({
      where: {
        id: userToken.id,
      },
      data: {
        usedAt: new Date(),
      },
    }),
  ]);
  return {
    message: "Email verification successful",
  };
};

export const resendVerificationService = async (email: string) => {
  const normalizedEmail = email.trim().toLowerCase();

  const user = await prisma.user.findUnique({
    where: {
      email: normalizedEmail,
    },
    select: {
      id: true,
      email: true,
      isEmailVerified: true,
      status: true,
    },
  });

  if (!user || user.isEmailVerified || user.status !== "ACTIVE") {
    return {
      message:
        "If the account requires verification, a verification email will be sent.",
    };
  }

  await sendVerificationEmail(user.id, user.email);

  return {
    message:
      "If the account requires verification, a verification email will be sent.",
  };
};
