import argon2 from "argon2";
import jwt from "jsonwebtoken";
import { prisma } from "../lib/prisma.js";
import type {
  ChangePasswordInput,
  ForgotPasswordInput,
  GoogleLoginInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
} from "../validations/auth.validation.js";
import { ApiError } from "../utils/api-error.js";
import { generateToken, hashToken } from "../utils/token.js";
import { sendEmail } from "../lib/mailer.js";
import { verificationEmailTemplate } from "../utils/email-template.js";
import { googleClient, googleClientId } from "../utils/google.js";
import { createCompanySlug } from "../utils/slug.js";
import { createAuthSession } from "../utils/auth-session.js";

const EMAIL_VERIFICATION_TTL_MS = 60 * 60 * 1000; // maksimal 1 jam
const EMAIL_VERIFICATION_RESEND_COOLDOWN_MS = 60 * 1000;
const EMAIL_VERIFICATION_MAX_PER_HOUR = 5;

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
      deletedAt: true,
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

  const session = await createAuthSession(user);

  return {
    message: "Login successful",
    accessToken: session.accessToken,
    refreshToken: session.refreshToken,
    user: {
      id: user.id.toString(),
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      isEmailVerified: user.isEmailVerified,
    },
  };
};

export const sendVerificationEmail = async (
  userId: bigint,
  email: string,
): Promise<boolean> => {
  const verificationToken = generateToken();
  const tokenHash = hashToken(verificationToken);

  const expiresAt = new Date(Date.now() + EMAIL_VERIFICATION_TTL_MS);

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

  const verificationUrl = `${frontendUrl.replace(/\/$/, "")}/verify-email?token=${verificationToken}&email=${encodeURIComponent(email)}`;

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

export const isVerificationRateLimited = async (
  userId: bigint,
): Promise<boolean> => {
  const now = Date.now();

  const recentToken = await prisma.userToken.findFirst({
    where: {
      userId,
      type: "EMAIL_VERIFICATION",
      usedAt: null,
      createdAt: {
        gte: new Date(now - EMAIL_VERIFICATION_RESEND_COOLDOWN_MS),
      },
    },
    select: { id: true },
  });

  if (recentToken) {
    return true;
  }

  const recentTokenCount = await prisma.userToken.count({
    where: {
      userId,
      type: "EMAIL_VERIFICATION",
      createdAt: {
        gte: new Date(now - 60 * 60_000),
      },
    },
  });

  return recentTokenCount >= EMAIL_VERIFICATION_MAX_PER_HOUR;
};

export const verifyEmailService = async (token: string) => {
  const normalizedToken = token.trim();
  const tokenHash = hashToken(normalizedToken);

  const userToken = await prisma.userToken.findUnique({
    where: { tokenHash },
    include: {
      user: {
        select: {
          id: true,
          isEmailVerified: true,
          status: true,
          deletedAt: true,
        },
      },
    },
  });

  if (!userToken || userToken.type !== "EMAIL_VERIFICATION") {
    throw new ApiError(
      "Link verifikasi tidak valid. Minta email verifikasi baru.",
      400,
      "VERIFICATION_TOKEN_INVALID",
    );
  }

  // Akun hanya dapat diverifikasi satu kali.
  if (userToken.user.isEmailVerified) {
    throw new ApiError(
      "Email sudah diverifikasi. Silakan login kembali.",
      400,
      "EMAIL_ALREADY_VERIFIED",
    );
  }

  if (userToken.usedAt) {
    throw new ApiError(
      "Link verifikasi sudah tidak berlaku. Minta email verifikasi baru.",
      400,
      "VERIFICATION_TOKEN_INVALID",
    );
  }

  const now = new Date();

  if (userToken.expiresAt <= now) {
    throw new ApiError(
      "Link verifikasi sudah kedaluwarsa (berlaku maksimal 1 jam). Minta email verifikasi baru, lalu login kembali setelah verifikasi.",
      400,
      "VERIFICATION_TOKEN_EXPIRED",
    );
  }

  if (userToken.user.deletedAt || userToken.user.status !== "ACTIVE") {
    throw new ApiError("Akun tidak aktif", 403, "ACCOUNT_INACTIVE");
  }

  await prisma.$transaction(async (tx) => {
    // Klaim token secara atomik agar hanya bisa digunakan satu kali.
    const claimedToken = await tx.userToken.updateMany({
      where: {
        id: userToken.id,
        type: "EMAIL_VERIFICATION",
        usedAt: null,
        expiresAt: { gt: now },
      },
      data: { usedAt: now },
    });

    if (claimedToken.count !== 1) {
      throw new ApiError(
        "Link verifikasi sudah tidak berlaku. Minta email verifikasi baru.",
        400,
        "VERIFICATION_TOKEN_INVALID",
      );
    }

    const verifiedUser = await tx.user.updateMany({
      where: { id: userToken.userId, isEmailVerified: false },
      data: { isEmailVerified: true },
    });

    if (verifiedUser.count !== 1) {
      throw new ApiError(
        "Email sudah diverifikasi. Silakan login kembali.",
        400,
        "EMAIL_ALREADY_VERIFIED",
      );
    }

    // Token verifikasi lain yang belum dipakai ikut dianggap tidak berlaku.
    await tx.userToken.updateMany({
      where: {
        userId: userToken.userId,
        type: "EMAIL_VERIFICATION",
        usedAt: null,
        id: { not: userToken.id },
      },
      data: { usedAt: now },
    });

    // Setelah verifikasi berhasil, pengguna wajib login kembali.
    // Cabut refresh token lama agar sesi sebelumnya tidak diperpanjang otomatis.
    await tx.userToken.updateMany({
      where: {
        userId: userToken.userId,
        type: "REFRESH_TOKEN",
        usedAt: null,
      },
      data: { usedAt: now },
    });
  });

  return {
    message: "Email berhasil diverifikasi. Silakan login kembali.",
  };
};

export const resendVerificationService = async (email: string) => {
  const normalizedEmail = email.trim().toLowerCase();

  const genericResponse = {
    message:
      "Jika akun belum terverifikasi, email verifikasi baru telah dikirim. Periksa inbox atau folder spam kamu.",
  };

  const user = await prisma.user.findUnique({
    where: {
      email: normalizedEmail,
    },
    select: {
      id: true,
      email: true,
      isEmailVerified: true,
      status: true,
      deletedAt: true,
    },
  });

  // Hanya akun aktif yang belum terverifikasi yang boleh meminta kirim ulang.
  if (
    !user ||
    user.deletedAt ||
    user.isEmailVerified ||
    user.status !== "ACTIVE"
  ) {
    return genericResponse;
  }

  if (await isVerificationRateLimited(user.id)) {
    throw new ApiError(
      "Terlalu banyak permintaan verifikasi email. Tunggu sekitar 1 menit lalu coba lagi.",
      429,
      "VERIFICATION_RATE_LIMITED",
    );
  }

  const sent = await sendVerificationEmail(user.id, user.email);

  if (!sent) {
    throw new ApiError(
      "Gagal mengirim email verifikasi. Silakan coba lagi nanti.",
      502,
      "VERIFICATION_EMAIL_FAILED",
    );
  }

  return genericResponse;
};

export const googleLoginService = async (body: GoogleLoginInput) => {
  const ticket = await googleClient.verifyIdToken({
    idToken: body.idToken,
    audience: googleClientId,
  });

  const payload = ticket.getPayload();

  if (!payload || !payload.sub || !payload.email) {
    throw new ApiError("Invalid Google account", 401);
  }

  if (payload.email_verified !== true) {
    throw new ApiError("Google email belum terverifikasi", 403);
  }

  const email = payload.email.toLowerCase();

  // Cari akun berdasarkan Google ID
  let user = await prisma.user.findUnique({
    where: {
      googleId: payload.sub,
    },
  });

  if (user) {
    if (user.deletedAt || user.status !== "ACTIVE") {
      throw new ApiError("Akun tidak aktif", 403);
    }
  } else {
    // Jangan otomatis menghubungkan akun manual berdasarkan email
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      throw new ApiError(
        "Email sudah terdaftar. Silakan login menggunakan metode sebelumnya.",
        409,
      );
    }

    user = await prisma.user.create({
      data: {
        email,
        googleId: payload.sub,
        fullName: payload.name ?? null,
        profilePic: payload.picture ?? null,
        role: "USER",
        isEmailVerified: true,
      },
    });
  }

  const session = await createAuthSession(user);

  return {
    message: "Google login successful",
    accessToken: session.accessToken,
    refreshToken: session.refreshToken,
    user: {
      id: user.id.toString(),
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      isEmailVerified: user.isEmailVerified,
      profilePic: user.profilePic,
    },
  };
};

export const forgotPasswordService = async (body: ForgotPasswordInput) => {
  const email = body.email.toLowerCase().trim();

  const genericResponse = {
    message:
      "Jika email terdaftar, instruksi reset password akan dikirim ke email tersebut.",
  };

  // 1. Cari akun berdasarkan email
  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      email: true,
      status: true,
      password: true,
      deletedAt: true,
    },
  });

  // Jangan mengungkap apakah email terdaftar. Akun yang dibuat lewat Google
  // (password NULL) tidak memakai alur reset password email + password.
  if (!user || user.deletedAt || user.status !== "ACTIVE" || !user.password) {
    return genericResponse;
  }

  // 2. Batasi pengiriman: minimal 60 detik antar-request
  const now = new Date();

  const recentToken = await prisma.userToken.findFirst({
    where: {
      userId: user.id,
      type: "PASSWORD_RESET",
      createdAt: {
        gte: new Date(now.getTime() - 60 * 1000),
      },
    },
  });

  if (recentToken) {
    return genericResponse;
  }

  // Maksimal 5 request dalam 1 jam
  const requestCount = await prisma.userToken.count({
    where: {
      userId: user.id,
      type: "PASSWORD_RESET",
      createdAt: {
        gte: new Date(now.getTime() - 60 * 60 * 1000),
      },
    },
  });

  if (requestCount >= 5) {
    return genericResponse;
  }

  // 3. Pastikan URL frontend tersedia
  const frontendUrl = process.env.FRONTEND_URL;

  if (!frontendUrl) {
    throw new Error("FRONTEND_URL belum dikonfigurasi");
  }

  // 4. Buat token dan simpan hash-nya
  const resetToken = generateToken();
  const tokenHash = hashToken(resetToken);
  const expiresAt = new Date(now.getTime() + 60 * 60 * 1000);

  await prisma.$transaction([
    prisma.userToken.updateMany({
      where: {
        userId: user.id,
        type: "PASSWORD_RESET",
        usedAt: null,
      },
      data: {
        usedAt: now,
      },
    }),
    prisma.userToken.create({
      data: {
        userId: user.id,
        tokenHash,
        type: "PASSWORD_RESET",
        expiresAt,
      },
    }),
  ]);

  // 5. Kirim email reset password
  const resetUrl = `${frontendUrl.replace(/\/$/, "")}/reset-password?token=${resetToken}`;

  try {
    await sendEmail({
      to: user.email,
      subject: "Reset Your Job Board Password",
      html: `
        <div style="font-family: Arial, sans-serif; line-height: 1.6;">
          <h2>Password Reset Request</h2>
          <p>Kami menerima permintaan untuk mengatur ulang password akun Job Board kamu.</p>
          <p>Klik tombol berikut untuk membuat password baru:</p>
          <a
            href="${resetUrl}"
            target="_blank" 
        rel="noopener noreferrer"
            style="
              display: inline-block;
              padding: 12px 20px;
              background-color: #2563eb;
              color: white;
              text-decoration: none;
              border-radius: 6px;
            "
          >
            Reset Password
          </a>
          <p>Link ini hanya berlaku selama 1 jam dan hanya dapat digunakan satu kali.</p>
          <p>Jika kamu tidak meminta reset password, abaikan email ini.</p>
        </div>
      `,
    });
  } catch (error) {
    // Nonaktifkan token jika email gagal dikirim
    await prisma.userToken.updateMany({
      where: {
        tokenHash,
        usedAt: null,
      },
      data: {
        usedAt: new Date(),
      },
    });

    console.error("Failed to send password reset email:", error);
  }

  return genericResponse;
};

export const resetPasswordService = async (body: ResetPasswordInput) => {
  // 1. Hash token dari request
  const tokenHash = hashToken(body.token);

  // 2. Cari token di database
  const userToken = await prisma.userToken.findUnique({
    where: {
      tokenHash,
    },
    include: {
      user: {
        select: {
          id: true,
          status: true,
          password: true,
          deletedAt: true,
        },
      },
    },
  });

  // 3. Pastikan token valid
  if (
    !userToken ||
    userToken.type !== "PASSWORD_RESET" ||
    userToken.usedAt !== null ||
    userToken.expiresAt <= new Date()
  ) {
    throw new ApiError(
      "Token reset password tidak valid atau sudah kedaluwarsa",
      400,
    );
  }

  // 4. Pastikan akun masih aktif
  if (userToken.user.deletedAt || userToken.user.status !== "ACTIVE") {
    throw new ApiError("Akun tidak aktif", 403);
  }

  // Reset password hanya untuk akun pendaftaran email + password.
  // Akun Google-only (password NULL) wajib login lewat Google atau mengatur
  // password dari halaman profil setelah login.
  const currentPassword = userToken.user.password;

  if (!currentPassword) {
    throw new ApiError(
      "Akun ini terdaftar melalui Google. Silakan login dengan Google atau atur password dari halaman profil setelah login.",
      400,
      "GOOGLE_ACCOUNT_RESET_NOT_ALLOWED",
    );
  }

  const isSamePassword = await argon2.verify(currentPassword, body.newPassword);

  if (isSamePassword) {
    throw new ApiError(
      "Password baru tidak boleh sama dengan password lama",
      400,
    );
  }

  // 5. Hash password baru
  const hashedPassword = await argon2.hash(body.newPassword);

  // 6. Simpan password dan tandai token sudah digunakan
  const now = new Date();

  await prisma.$transaction(async (tx) => {
    const updatedToken = await tx.userToken.updateMany({
      where: {
        id: userToken.id,
        type: "PASSWORD_RESET",
        usedAt: null,
        expiresAt: {
          gt: now,
        },
      },
      data: {
        usedAt: now,
      },
    });

    // Mencegah token digunakan dua kali secara bersamaan
    if (updatedToken.count !== 1) {
      throw new ApiError(
        "Token reset password tidak valid atau sudah kedaluwarsa",
        400,
      );
    }

    await tx.user.update({
      where: {
        id: userToken.userId,
      },
      data: {
        password: hashedPassword,
      },
    });

    // Nonaktifkan token reset password lain yang belum digunakan
    await tx.userToken.updateMany({
      where: {
        userId: userToken.userId,
        type: "PASSWORD_RESET",
        usedAt: null,
      },
      data: {
        usedAt: now,
      },
    });
  });

  return {
    message: "Password berhasil diubah. Silakan login kembali.",
  };
};

export const changePasswordService = async (
  userId: bigint,
  body: ChangePasswordInput,
) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      password: true,
      status: true,
      deletedAt: true,
    },
  });

  if (!user || user.deletedAt) {
    throw new ApiError("Akun tidak ditemukan", 404);
  }

  if (user.status !== "ACTIVE") {
    throw new ApiError("Akun tidak aktif", 403);
  }

  // Akun dengan password wajib memverifikasi password lama.
  // Akun Google (password NULL) boleh langsung membuat password baru.
  if (user.password) {
    if (!body.currentPassword) {
      throw new ApiError("Password saat ini wajib diisi", 400);
    }

    const isCurrentPasswordValid = await argon2.verify(
      user.password,
      body.currentPassword,
    );

    if (!isCurrentPasswordValid) {
      throw new ApiError("Password saat ini salah", 400);
    }

    const isSameAsOldPassword = await argon2.verify(
      user.password,
      body.newPassword,
    );

    if (isSameAsOldPassword) {
      throw new ApiError(
        "Password baru tidak boleh sama dengan password lama",
        400,
      );
    }
  }

  const hashedPassword = await argon2.hash(body.newPassword);
  const now = new Date();

  await prisma.$transaction([
    prisma.user.update({
      where: { id: userId },
      data: {
        password: hashedPassword,
      },
    }),
    // Cabut semua refresh token agar semua perangkat login ulang.
    prisma.userToken.updateMany({
      where: {
        userId,
        type: "REFRESH_TOKEN",
        usedAt: null,
      },
      data: {
        usedAt: now,
      },
    }),
  ]);

  return {
    message: "Password berhasil diubah. Silakan login kembali.",
  };
};

export const refreshTokenService = async (refreshToken: string) => {
  if (!refreshToken) {
    throw new ApiError("Refresh token required", 401);
  }
  // 1. Hash Refresh Token dari cookie
  const tokenHash = hashToken(refreshToken);

  // 2. Cari Refresh Token di database
  const storedToken = await prisma.userToken.findUnique({
    where: {
      tokenHash,
    },
    include: {
      user: {
        select: {
          id: true,
          fullName: true,
          email: true,
          role: true,
          status: true,
          isEmailVerified: true,
          profilePic: true,
          deletedAt: true,
        },
      },
    },
  });

  const now = new Date();

  // 3. Validasi Refresh Token

  if (
    !storedToken ||
    storedToken.type !== "REFRESH_TOKEN" ||
    storedToken.usedAt !== null ||
    storedToken.expiresAt <= now
  ) {
    throw new ApiError("Invalid or expired refresh token", 401);
  }

  // 4. Periksa status akun
  const user = storedToken.user;

  if (user.deletedAt || user.status !== "ACTIVE") {
    throw new ApiError("Account is not active", 403);
  }

  // 5. Buat Access Token baru
  const jwtSecret = process.env.JWT_SECRET;

  if (!jwtSecret) {
    throw new Error("JWT_SECRET belum dikonfigurasi");
  }

  const accessToken = jwt.sign(
    {
      userId: user.id.toString(),
      role: user.role,
      email: user.email,
    },
    jwtSecret,
    { expiresIn: "15m" },
  );

  // 6. Buat Refresh Token baru
  const newRefreshToken = generateToken();
  const newTokenHash = hashToken(newRefreshToken);

  const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  // 7. Rotasi token dalam satu transaksi
  await prisma.$transaction(async (tx) => {
    // Kunci baris user agar rotasi refresh token tidak balapan dengan proses
    // yang mencabut semua refresh token (verifikasi email, ubah/reset password).
    // Tanpa ini, refresh yang berjalan bersamaan dapat membuat token baru
    // tepat setelah pencabutan sehingga sesi lama tetap hidup.
    await tx.$queryRaw`SELECT id FROM "users" WHERE id = ${user.id} FOR UPDATE`;

    const updatedToken = await tx.userToken.updateMany({
      where: {
        id: storedToken.id,
        type: "REFRESH_TOKEN",
        usedAt: null,
        expiresAt: {
          gt: now,
        },
      },
      data: {
        usedAt: now,
      },
    });

    // Mencegah token lama digunakan dua kali
    if (updatedToken.count !== 1) {
      throw new ApiError("Invalid or expired refresh token", 401);
    }

    await tx.userToken.create({
      data: {
        userId: user.id,
        tokenHash: newTokenHash,
        type: "REFRESH_TOKEN",
        expiresAt,
      },
    });
  });

  return {
    message: "Token refreshed successfully",
    accessToken,
    refreshToken: newRefreshToken,
    user: {
      id: user.id.toString(),
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      isEmailVerified: user.isEmailVerified,
      profilePic: user.profilePic,
    },
  };
};

export const logoutService = async (refreshToken?: string) => {
  // 1. Jika tidak ada Refresh Token, logout tetap dianggap berhasil
  if (!refreshToken) {
    return {
      message: "Logout successful",
    };
  }

  // 2. Hash Refresh Token
  const tokenHash = hashToken(refreshToken);

  // 3. Cabut Refresh Token dari database
  await prisma.userToken.updateMany({
    where: {
      tokenHash,
      type: "REFRESH_TOKEN",
      usedAt: null,
    },
    data: {
      usedAt: new Date(),
    },
  });

  return {
    message: "Logout successful",
  };
};
