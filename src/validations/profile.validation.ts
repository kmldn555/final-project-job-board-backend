import { z } from "zod";
import { EDUCATION_LEVELS } from "../utils/education-level.js";
import {
  coordinateSchema,
  nullableText,
  phoneSchema,
  validateCoordinatePair,
} from "./shared.js";

const birthDateSchema = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? null : value),
  z
    .string({ error: "Tanggal lahir tidak valid" })
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal lahir harus YYYY-MM-DD")
    .refine((value) => {
      const date = new Date(`${value}T00:00:00.000Z`);

      return (
        !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value
      );
    }, "Tanggal lahir tidak valid")
    .refine((value) => {
      const date = new Date(`${value}T00:00:00.000Z`);
      const now = new Date();
      const todayUtc = Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        now.getUTCDate(),
      );

      return date.getTime() <= todayUtc;
    }, "Tanggal lahir tidak boleh di masa depan")
    .nullable()
    .optional(),
);

export const updateProfileSchema = z
  .object({
    fullName: z
      .string({ error: "Nama lengkap tidak valid" })
      .trim()
      .min(2, "Nama lengkap minimal 2 karakter")
      .max(100, "Nama lengkap maksimal 100 karakter")
      .optional(),
    email: z.email("Format email tidak valid").max(255).optional(),
    phone: phoneSchema,
    birthPlace: nullableText(100, "Tempat lahir"),
    birthDate: birthDateSchema,
    gender: z
      .enum(["MALE", "FEMALE"], { error: "Jenis kelamin tidak valid" })
      .nullable()
      .optional(),
    educationLevel: z.preprocess(
      (value) => (value === "" ? null : value),
      z
        .enum(EDUCATION_LEVELS, { error: "Pendidikan terakhir tidak valid" })
        .nullable()
        .optional(),
    ),
    address: nullableText(255, "Alamat domisili"),
    city: nullableText(100, "Kota domisili"),
    latitude: coordinateSchema(-90, 90, "Latitude"),
    longitude: coordinateSchema(-180, 180, "Longitude"),
    markAsComplete: z
      .boolean({ error: "markAsComplete harus berupa boolean" })
      .optional(),
  })
  .superRefine(validateCoordinatePair);

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
