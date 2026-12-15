import type { Gender } from "../generated/prisma/enums.js";

export const REQUIRED_PROFILE_FIELDS = [
  "birthPlace",
  "birthDate",
  "gender",
  "educationLevel",
  "address",
  "city",
] as const;

export type RequiredProfileField = (typeof REQUIRED_PROFILE_FIELDS)[number];

export const PROFILE_FIELD_LABELS: Record<RequiredProfileField, string> = {
  birthPlace: "Tempat lahir",
  birthDate: "Tanggal lahir",
  gender: "Jenis kelamin",
  educationLevel: "Pendidikan terakhir",
  address: "Alamat domisili",
  city: "Kota domisili",
};

export type ProfileCompletenessInput = {
  birthPlace: string | null;
  birthDate: Date | null;
  gender: Gender | null;
  educationLevel: string | null;
  address: string | null;
  city: string | null;
} | null;

export const getMissingProfileFields = (
  profile: ProfileCompletenessInput,
): RequiredProfileField[] => {
  if (!profile) {
    return [...REQUIRED_PROFILE_FIELDS];
  }

  return REQUIRED_PROFILE_FIELDS.filter((field) => {
    const value = profile[field];

    if (value === null || value === undefined) {
      return true;
    }

    if (typeof value === "string") {
      return value.trim().length === 0;
    }

    return false;
  });
};

export const isProfileComplete = (profile: ProfileCompletenessInput): boolean =>
  getMissingProfileFields(profile).length === 0;

export const formatMissingProfileMessage = (
  missingFields: RequiredProfileField[],
): string => {
  const labels = missingFields.map((field) => PROFILE_FIELD_LABELS[field]);

  return `Profil belum lengkap. Lengkapi terlebih dahulu: ${labels.join(", ")}.`;
};
