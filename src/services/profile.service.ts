import {
  destroyCloudinaryImage,
  uploadProfilePhoto,
} from "../lib/cloudinary.js";
import { prisma } from "../lib/prisma.js";
import { ProfileRow, UserRow } from "../types/profile.js";
import { extractCloudinaryPublicId } from "../utils/cloudinary-url.js";
import { ApiError } from "../utils/api-error.js";
import { detectImageType } from "../utils/image.js";
import {
  formatMissingProfileMessage,
  getMissingProfileFields,
  isProfileComplete,
  PROFILE_FIELD_LABELS,
} from "../utils/profile-completeness.js";
import type { UpdateProfileInput } from "../validations/profile.validation.js";
import {
  isVerificationRateLimited,
  sendVerificationEmail,
} from "./auth.service.js";

const MAX_PHOTO_SIZE = 1024 * 1024; // 1 MB

const toNumberOrNull = (value: unknown): number | null => {
  if (value === null || value === undefined) {
    return null;
  }

  const parsed = Number(value);

  return Number.isNaN(parsed) ? null : parsed;
};

const serializeProfile = (profile: ProfileRow | null) => {
  if (!profile) {
    return null;
  }

  return {
    birthPlace: profile.birthPlace,
    birthDate: profile.birthDate
      ? profile.birthDate.toISOString().slice(0, 10)
      : null,
    gender: profile.gender,
    educationLevel: profile.educationLevel,
    address: profile.address,
    city: profile.city,
    latitude: toNumberOrNull(profile.latitude),
    longitude: toNumberOrNull(profile.longitude),
  };
};

const buildProfileResponse = (user: UserRow) => {
  const missingFields = getMissingProfileFields(user.userProfile);

  return {
    user: {
      id: user.id.toString(),
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      profilePic: user.profilePic,
      role: user.role,
      isEmailVerified: user.isEmailVerified,
    },
    profile: serializeProfile(user.userProfile),
    isProfileComplete: isProfileComplete(user.userProfile),
    missingFields,
  };
};

const parseBirthDate = (value: string | null): Date | null => {
  if (value === null) {
    return null;
  }

  return new Date(`${value}T00:00:00.000Z`);
};

export const getMyProfileService = async (userId: bigint) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      fullName: true,
      email: true,
      phone: true,
      profilePic: true,
      role: true,
      isEmailVerified: true,
      status: true,
      deletedAt: true,
      userProfile: true,
    },
  });

  if (!user || user.deletedAt) {
    throw new ApiError("Akun tidak ditemukan", 404);
  }

  if (user.status !== "ACTIVE") {
    throw new ApiError("Akun tidak aktif", 403);
  }

  return buildProfileResponse(user);
};

export const updateMyProfileService = async (
  userId: bigint,
  body: UpdateProfileInput,
) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      role: true,
      status: true,
      deletedAt: true,
      userProfile: true,
    },
  });

  if (!user || user.deletedAt) {
    throw new ApiError("Akun tidak ditemukan", 404);
  }

  if (user.status !== "ACTIVE") {
    throw new ApiError("Akun tidak aktif", 403);
  }

  const {
    email,
    fullName,
    phone,
    birthPlace,
    birthDate,
    gender,
    educationLevel,
    address,
    city,
    latitude,
    longitude,
    markAsComplete,
  } = body;

  const profileFieldKeys = [
    "birthPlace",
    "birthDate",
    "gender",
    "educationLevel",
    "address",
    "city",
    "latitude",
    "longitude",
  ] as const;

  const hasProfileChanges = profileFieldKeys.some(
    (key) => body[key] !== undefined,
  );

  if (
    fullName === undefined &&
    email === undefined &&
    phone === undefined &&
    !hasProfileChanges &&
    !markAsComplete
  ) {
    throw new ApiError("Tidak ada data yang diubah", 400);
  }

  // Gabungkan data lama dengan data baru untuk mengecek kelengkapan
  // sebelum menyimpan apa pun.
  const currentProfile = user.userProfile;
  const mergedProfile = {
    birthPlace:
      birthPlace !== undefined
        ? birthPlace
        : (currentProfile?.birthPlace ?? null),
    birthDate:
      birthDate !== undefined
        ? parseBirthDate(birthDate)
        : (currentProfile?.birthDate ?? null),
    gender: gender !== undefined ? gender : (currentProfile?.gender ?? null),
    educationLevel:
      educationLevel !== undefined
        ? educationLevel
        : (currentProfile?.educationLevel ?? null),
    address:
      address !== undefined ? address : (currentProfile?.address ?? null),
    city: city !== undefined ? city : (currentProfile?.city ?? null),
  };

  if (markAsComplete) {
    const missingFields = getMissingProfileFields(mergedProfile);

    if (missingFields.length > 0) {
      throw new ApiError(
        `${formatMissingProfileMessage(missingFields)} Silakan lengkapi profil terlebih dahulu.`,
        400,
      );
    }
  }

  const normalizedEmail =
    email !== undefined ? email.trim().toLowerCase() : undefined;

  const emailChanged =
    normalizedEmail !== undefined && normalizedEmail !== user.email;

  if (emailChanged) {
    const existingUser = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true },
    });

    if (existingUser) {
      throw new ApiError("Email sudah terdaftar", 409);
    }

    // Batasi pengiriman email verifikasi agar tidak bisa spam.
    if (await isVerificationRateLimited(userId)) {
      throw new ApiError(
        "Terlalu banyak permintaan verifikasi email. Silakan coba lagi nanti.",
        429,
      );
    }
  }

  const userData = {
    ...(fullName !== undefined ? { fullName } : {}),
    ...(phone !== undefined ? { phone } : {}),
    // Email baru wajib diverifikasi ulang sebelum dianggap verified.
    ...(emailChanged ? { email: normalizedEmail, isEmailVerified: false } : {}),
  };

  const profileData = {
    ...(birthPlace !== undefined ? { birthPlace } : {}),
    ...(birthDate !== undefined
      ? { birthDate: parseBirthDate(birthDate) }
      : {}),
    ...(gender !== undefined ? { gender } : {}),
    ...(educationLevel !== undefined ? { educationLevel } : {}),
    ...(address !== undefined ? { address } : {}),
    ...(city !== undefined ? { city } : {}),
    ...(latitude !== undefined ? { latitude } : {}),
    ...(longitude !== undefined ? { longitude } : {}),
  };

  await prisma.$transaction(async (tx) => {
    if (Object.keys(userData).length > 0) {
      await tx.user.update({
        where: { id: userId },
        data: userData,
      });
    }

    // Email perusahaan milik ADMIN ikut disinkronkan saat email akun berubah.
    if (emailChanged && normalizedEmail && user.role === "ADMIN") {
      await tx.company.updateMany({
        where: { adminId: userId },
        data: { email: normalizedEmail },
      });
    }

    if (hasProfileChanges) {
      await tx.userProfile.upsert({
        where: { userId },
        create: {
          userId,
          ...profileData,
        },
        update: profileData,
      });
    }
  });

  let emailVerificationSent: boolean | undefined;

  if (emailChanged && normalizedEmail) {
    emailVerificationSent = await sendVerificationEmail(
      userId,
      normalizedEmail,
    );
  }

  const profileResponse = await getMyProfileService(userId);

  return {
    message: "Profil berhasil diperbarui",
    ...(emailChanged ? { emailVerificationSent } : {}),
    ...profileResponse,
  };
};

export const uploadProfilePhotoService = async (
  userId: bigint,
  file?: Express.Multer.File,
) => {
  if (!file || file.buffer.length === 0) {
    throw new ApiError("File foto profil wajib diunggah", 400);
  }

  if (file.buffer.length > MAX_PHOTO_SIZE) {
    throw new ApiError("Ukuran foto profil maksimal 1 MB", 400);
  }

  // Validasi isi file, bukan ekstensi/mimetype saja.
  if (!detectImageType(file.buffer)) {
    throw new ApiError(
      "File foto profil bukan gambar JPG, JPEG, atau PNG yang valid",
      400,
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, profilePic: true, status: true, deletedAt: true },
  });

  if (!user || user.deletedAt) {
    throw new ApiError("Akun tidak ditemukan", 404);
  }

  if (user.status !== "ACTIVE") {
    throw new ApiError("Akun tidak aktif", 403);
  }

  const uploaded = await uploadProfilePhoto(file.buffer);

  try {
    await prisma.user.update({
      where: { id: userId },
      data: { profilePic: uploaded.url },
    });
  } catch (error) {
    // Jangan tinggalkan aset yatim di Cloudinary jika penyimpanan gagal.
    await destroyCloudinaryImage(uploaded.publicId);
    throw error;
  }

  if (user.profilePic && user.profilePic !== uploaded.url) {
    await destroyCloudinaryImage(extractCloudinaryPublicId(user.profilePic));
  }

  return {
    message: "Foto profil berhasil diperbarui",
    profilePic: uploaded.url,
  };
};

export const removeProfilePhotoService = async (userId: bigint) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { profilePic: true, deletedAt: true },
  });

  if (!user || user.deletedAt) {
    throw new ApiError("Akun tidak ditemukan", 404);
  }

  if (!user.profilePic) {
    return {
      message: "Foto profil sudah kosong",
      profilePic: null,
    };
  }

  await prisma.user.update({
    where: { id: userId },
    data: { profilePic: null },
  });

  await destroyCloudinaryImage(extractCloudinaryPublicId(user.profilePic));

  return {
    message: "Foto profil berhasil dihapus",
    profilePic: null,
  };
};

/**
 * Dipakai fitur Apply Job: tolak lamaran jika profil wajib belum lengkap.
 */
export const assertProfileComplete = async (userId: bigint) => {
  const profile = await prisma.userProfile.findUnique({
    where: { userId },
  });

  const missingFields = getMissingProfileFields(profile);

  if (missingFields.length > 0) {
    const labels = missingFields
      .map((field) => PROFILE_FIELD_LABELS[field])
      .join(", ");

    throw new ApiError(
      `Profil belum lengkap. Lengkapi terlebih dahulu: ${labels}. Silakan lengkapi profil sebelum melamar pekerjaan.`,
      400,
    );
  }

  return profile;
};
