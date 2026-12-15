import { z } from "zod";

/**
 * String opsional yang boleh dikosongkan ("" atau null) untuk menghapus nilai.
 */
export const nullableText = (max: number, label: string) =>
  z
    .string({ error: `${label} tidak valid` })
    .trim()
    .max(max, `${label} maksimal ${max} karakter`)
    .transform((value) => (value.length === 0 ? null : value))
    .nullable()
    .optional();

export const phoneSchema = z
  .string({ error: "Nomor telepon tidak valid" })
  .trim()
  .max(20, "Nomor telepon maksimal 20 karakter")
  .regex(/^(\+?[0-9\s()-]+)?$/, "Format nomor telepon tidak valid")
  .transform((value) => (value.length === 0 ? null : value))
  .nullable()
  .optional();

export const coordinateSchema = (min: number, max: number, label: string) =>
  z.preprocess(
    (value) => {
      if (value === null || value === undefined) {
        return value;
      }

      if (typeof value === "string") {
        const trimmed = value.trim();

        if (trimmed === "") {
          return null;
        }

        const parsed = Number(trimmed);

        return Number.isNaN(parsed) ? value : parsed;
      }

      return value;
    },
    z
      .number({ error: `${label} harus berupa angka` })
      .min(min, `${label} minimal ${min}`)
      .max(max, `${label} maksimal ${max}`)
      .nullable()
      .optional(),
  );

/**
 * Latitude dan longitude hanya disimpan jika tersedia, dan harus berpasangan.
 */
export const validateCoordinatePair = (
  data: { latitude?: number | null; longitude?: number | null },
  ctx: z.RefinementCtx,
) => {
  const hasLatitude = data.latitude !== null && data.latitude !== undefined;
  const hasLongitude = data.longitude !== null && data.longitude !== undefined;

  if (hasLatitude !== hasLongitude) {
    ctx.addIssue({
      code: "custom",
      message: "Latitude dan longitude harus diisi berpasangan",
      path: [hasLatitude ? "longitude" : "latitude"],
    });
  }
};
