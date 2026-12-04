import { z } from "zod";

export const userRegisterSchema = z
  .object({
    email: z.email("Format email tidak valid"),
    password: z
      .string()
      .min(8, "Password minimal 8 karakter")
      .regex(/[A-Z]/, "Password harus mengandung minimal satu huruf besar")
      .regex(/[a-z]/, "Password harus mengandung minimal satu huruf kecil")
      .regex(/[0-9]/, "Password harus mengandung minimal satu angka")
      .regex(
        /[^A-Za-z0-9]/,
        "Password harus mengandung minimal satu karakter spesial",
      ),
    confirmPassword: z.string().min(1, "Konfirmasi password wajib diisi"),
    role: z.literal("USER"),
    fullName: z.string().trim().min(2, "Name must be at least 2 characters"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Konfirmasi password tidak cocok",
    path: ["confirmPassword"],
  });
export const adminRegisterSchema = z
  .object({
    email: z.email("Format email tidak valid"),
    password: z
      .string()
      .min(8, "Password minimal 8 karakter")
      .regex(/[A-Z]/, "Password harus mengandung minimal satu huruf besar")
      .regex(/[a-z]/, "Password harus mengandung minimal satu huruf kecil")
      .regex(/[0-9]/, "Password harus mengandung minimal satu angka")
      .regex(
        /[^A-Za-z0-9]/,
        "Password harus mengandung minimal satu karakter spesial",
      ),
    confirmPassword: z.string().min(1, "Konfirmasi password wajib diisi"),
    role: z.literal("ADMIN"),
    companyName: z.string().trim().min(2, "Name must be at least 2 characters"),
    phone: z
      .string()
      .trim()
      .min(8, "Phone number must be at least 8 characters")
      .max(20, "Phone number is too long")
      .regex(/^\+?[0-9\s()-]+$/, "Invalid phone number"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Konfirmasi password tidak cocok",
    path: ["confirmPassword"],
  });

export const loginSchema = z.object({
  email: z.email("Format email tidak valid"),
  password: z.string().min(1, "Password wajib diisi"),
});

export const registerSchema = z.discriminatedUnion("role", [
  userRegisterSchema,
  adminRegisterSchema,
]);

export const verifyEmailSchema = z.object({
  token: z.string().min(1, "Verification token is required"),
});
export const resendVerificationSchema = z.object({
  email: z.email("Format email tidak valid"),
});
export const googleLoginSchema = z.object({
  idToken: z.string().min(1, "Google ID Token wajib diisi"),
});
export const forgotPasswordSchema = z.object({
  email: z.email("Format email tidak valid"),
});
export const resetPasswordSchema = z
  .object({
    token: z.string().min(1, "Token wajib diisi"),
    newPassword: z
      .string()
      .min(8, "Password minimal 8 karakter")
      .regex(/[A-Z]/, "Password harus mengandung minimal satu huruf besar")
      .regex(/[a-z]/, "Password harus mengandung minimal satu huruf kecil")
      .regex(/[0-9]/, "Password harus mengandung minimal satu angka")
      .regex(
        /[^A-Za-z0-9]/,
        "Password harus mengandung minimal satu karakter spesial",
      ),
    confirmPassword: z.string().min(1, "Konfirmasi password wajib diisi"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Password dan konfirmasi password tidak cocok",
    path: ["confirmPassword"],
  });
export type GoogleLoginInput = z.infer<typeof googleLoginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type VerifyEmailInput = z.infer<typeof verifyEmailSchema>;
export type ResendVerificationInput = z.infer<typeof resendVerificationSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
