import { prisma } from "../lib/prisma.js";
import {
  destroyCloudinaryImage,
  uploadCompanyLogo,
} from "../lib/cloudinary.js";
import { createCompanySlug } from "../utils/slug.js";
import { sanitizeRichText } from "../utils/sanitize-rich-text.js";
import { extractCloudinaryPublicId } from "../utils/cloudinary-url.js";
import { detectImageType } from "../utils/image.js";
import { ApiError } from "../utils/api-error.js";
import type { UpdateCompanyProfileInput } from "../validations/company.validation.js";
import {
  isVerificationRateLimited,
  sendVerificationEmail,
} from "./auth.service.js";

const MAX_IMAGE_SIZE = 1024 * 1024; // 1 MB

export type CompanyEmailVerificationDeps = {
  sendVerificationEmail: (userId: bigint, email: string) => Promise<boolean>;
};

const defaultEmailVerificationDeps: CompanyEmailVerificationDeps = {
  sendVerificationEmail,
};

type CompanyRow = {
  id: bigint;
  name: string;
  slug: string;
  phone: string;
  email: string;
  logo: string | null;
  description: string | null;
  industry: string | null;
  city: string | null;
  latitude: unknown;
  longitude: unknown;
  website: string | null;
};

const companySelect = {
  id: true,
  name: true,
  slug: true,
  phone: true,
  email: true,
  logo: true,
  description: true,
  industry: true,
  city: true,
  latitude: true,
  longitude: true,
  website: true,
  deletedAt: true,
} as const;

const toNumberOrNull = (value: unknown): number | null => {
  if (value === null || value === undefined) {
    return null;
  }

  const parsed = Number(value);

  return Number.isNaN(parsed) ? null : parsed;
};

const serializeCompany = (company: CompanyRow) => ({
  id: company.id.toString(),
  name: company.name,
  slug: company.slug,
  phone: company.phone,
  email: company.email,
  logo: company.logo,
  description: company.description,
  industry: company.industry,
  city: company.city,
  latitude: toNumberOrNull(company.latitude),
  longitude: toNumberOrNull(company.longitude),
  website: company.website,
});

const findMyCompany = async (userId: bigint) => {
  const company = await prisma.company.findUnique({
    where: { adminId: userId },
    select: companySelect,
  });

  if (!company || company.deletedAt) {
    throw new ApiError("Company profile tidak ditemukan", 404);
  }

  return company;
};

export const getMyCompanyService = async (userId: bigint) => {
  const company = await findMyCompany(userId);

  return {
    company: serializeCompany(company),
  };
};

export const updateMyCompanyService = async (
  userId: bigint,
  body: UpdateCompanyProfileInput,
  emailDeps: CompanyEmailVerificationDeps = defaultEmailVerificationDeps,
) => {
  const [company, admin] = await Promise.all([
    findMyCompany(userId),
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        role: true,
        status: true,
        deletedAt: true,
      },
    }),
  ]);

  if (!admin || admin.deletedAt || admin.role !== "ADMIN") {
    throw new ApiError("Akun admin tidak ditemukan", 404);
  }

  const {
    name,
    phone,
    email,
    industry,
    city,
    website,
    description,
    latitude,
    longitude,
  } = body;

  const hasChanges = [
    name,
    phone,
    email,
    industry,
    city,
    website,
    description,
    latitude,
    longitude,
  ].some((value) => value !== undefined);

  if (!hasChanges) {
    throw new ApiError("Tidak ada data yang diubah", 400);
  }

  const normalizedEmail =
    email !== undefined ? email.trim().toLowerCase() : undefined;

  // ADMIN = company: email perusahaan juga dipakai sebagai email login admin.
  // Jika berubah, akun admin wajib verifikasi ulang lewat email baru.
  const changedAdminEmail =
    normalizedEmail !== undefined && normalizedEmail !== admin.email
      ? normalizedEmail
      : null;

  if (changedAdminEmail) {
    const existingUser = await prisma.user.findUnique({
      where: { email: changedAdminEmail },
      select: { id: true },
    });

    if (existingUser && existingUser.id !== userId) {
      throw new ApiError("Email sudah terdaftar", 409);
    }

    if (await isVerificationRateLimited(userId)) {
      throw new ApiError(
        "Terlalu banyak permintaan verifikasi email. Silakan coba lagi nanti.",
        429,
        "VERIFICATION_RATE_LIMITED",
      );
    }
  }

  const data: {
    name?: string;
    slug?: string;
    phone?: string;
    email?: string;
    industry?: string | null;
    city?: string | null;
    website?: string | null;
    description?: string | null;
    latitude?: number | null;
    longitude?: number | null;
  } = {};

  if (name !== undefined) {
    data.name = name;

    if (name !== company.name) {
      data.slug = createCompanySlug(name);
    }
  }

  if (phone !== undefined) {
    data.phone = phone;
  }

  if (normalizedEmail !== undefined) {
    data.email = normalizedEmail;
  }

  if (industry !== undefined) {
    data.industry = industry;
  }

  if (city !== undefined) {
    data.city = city;
  }

  if (website !== undefined) {
    data.website = website;
  }

  if (description !== undefined) {
    if (description === null) {
      data.description = null;
    } else {
      const sanitized = sanitizeRichText(description);

      if (sanitized.length > 50_000) {
        throw new ApiError(
          "Deskripsi perusahaan terlalu panjang setelah sanitasi",
          400,
        );
      }

      data.description = sanitized.length > 0 ? sanitized : null;
    }
  }

  if (latitude !== undefined) {
    data.latitude = latitude;
  }

  if (longitude !== undefined) {
    data.longitude = longitude;
  }

  await prisma.$transaction(async (tx) => {
    await tx.company.update({
      where: { id: company.id },
      data,
    });

    if (changedAdminEmail) {
      await tx.user.update({
        where: { id: userId },
        data: {
          email: changedAdminEmail,
          isEmailVerified: false,
        },
      });
    }
  });

  let emailVerificationSent: boolean | undefined;

  if (changedAdminEmail) {
    emailVerificationSent = await emailDeps.sendVerificationEmail(
      userId,
      changedAdminEmail,
    );
  }

  const updated = await findMyCompany(userId);
  const requiresEmailVerification = Boolean(changedAdminEmail);

  const message = requiresEmailVerification
    ? emailVerificationSent
      ? "Company profile berhasil diperbarui. Email login admin ikut diubah; cek inbox email baru untuk verifikasi."
      : "Company profile berhasil diperbarui, tetapi email verifikasi gagal dikirim. Gunakan tombol kirim ulang di banner verifikasi."
    : "Company profile berhasil diperbarui";

  return {
    message,
    company: serializeCompany(updated),
    ...(requiresEmailVerification
      ? {
          requiresEmailVerification,
          emailVerificationSent: Boolean(emailVerificationSent),
        }
      : {}),
  };
};

export const uploadCompanyLogoService = async (
  userId: bigint,
  file?: Express.Multer.File,
) => {
  if (!file || file.buffer.length === 0) {
    throw new ApiError("File logo wajib diunggah", 400);
  }

  if (file.buffer.length > MAX_IMAGE_SIZE) {
    throw new ApiError("Ukuran logo maksimal 1 MB", 400);
  }

  if (!detectImageType(file.buffer)) {
    throw new ApiError(
      "File logo bukan gambar JPG, JPEG, atau PNG yang valid",
      400,
    );
  }

  const company = await findMyCompany(userId);

  const uploaded = await uploadCompanyLogo(file.buffer);

  try {
    await prisma.company.update({
      where: { id: company.id },
      data: { logo: uploaded.url },
    });
  } catch (error) {
    await destroyCloudinaryImage(uploaded.publicId);
    throw error;
  }

  if (company.logo && company.logo !== uploaded.url) {
    await destroyCloudinaryImage(extractCloudinaryPublicId(company.logo));
  }

  return {
    message: "Logo perusahaan berhasil diperbarui",
    logo: uploaded.url,
  };
};

export const removeCompanyLogoService = async (userId: bigint) => {
  const company = await findMyCompany(userId);

  if (!company.logo) {
    return {
      message: "Logo perusahaan sudah kosong",
      logo: null,
    };
  }

  await prisma.company.update({
    where: { id: company.id },
    data: { logo: null },
  });

  await destroyCloudinaryImage(extractCloudinaryPublicId(company.logo));

  return {
    message: "Logo perusahaan berhasil dihapus",
    logo: null,
  };
};
