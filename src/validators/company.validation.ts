import { z } from "zod";
import {
  coordinateSchema,
  nullableText,
  validateCoordinatePair,
} from "./shared.js";

const companyPhoneSchema = z
  .string({ error: "Nomor telepon tidak valid" })
  .trim()
  .min(8, "Nomor telepon minimal 8 karakter")
  .max(20, "Nomor telepon maksimal 20 karakter")
  .regex(/^\+?[0-9\s()-]+$/, "Format nomor telepon tidak valid")
  .optional();

export const updateCompanyProfileSchema = z
  .object({
    name: z
      .string({ error: "Nama perusahaan tidak valid" })
      .trim()
      .min(2, "Nama perusahaan minimal 2 karakter")
      .max(100, "Nama perusahaan maksimal 100 karakter")
      .optional(),
    phone: companyPhoneSchema,
    email: z.email("Format email tidak valid").max(255).optional(),
    industry: nullableText(100, "Industri"),
    city: nullableText(100, "Kota"),
    website: z.preprocess(
      (value) =>
        typeof value === "string" && value.trim() === "" ? null : value,
      z
        .string({ error: "Website tidak valid" })
        .trim()
        .max(255, "Website maksimal 255 karakter")
        .refine(
          (value) => /^https?:\/\//i.test(value),
          "Website harus diawali http:// atau https://",
        )
        .nullable()
        .optional(),
    ),
    description: z.preprocess(
      (value) =>
        typeof value === "string" && value.trim() === "" ? null : value,
      z
        .string({ error: "Deskripsi perusahaan tidak valid" })
        .max(50_000, "Deskripsi perusahaan maksimal 50.000 karakter")
        .nullable()
        .optional(),
    ),
    latitude: coordinateSchema(-90, 90, "Latitude"),
    longitude: coordinateSchema(-180, 180, "Longitude"),
  })
  .superRefine(validateCoordinatePair);

export type UpdateCompanyProfileInput = z.infer<
  typeof updateCompanyProfileSchema
>;
