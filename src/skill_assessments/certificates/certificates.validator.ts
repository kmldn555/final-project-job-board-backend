import { z } from "zod";

// Certificate Upload Params
export const certificateUploadParamsSchema = z.object({
  certificateId: z.string().regex(/^[1-9]\d*$/, "Invalid certificate ID"),
});

export type CertificateUploadParams = z.infer<
  typeof certificateUploadParamsSchema
>;

// Certificate Verification Params
export const certificateVerificationParamsSchema = z.object({
  certificateCode: z
    .string()
    .regex(/^JB-CERT-\d{10}$/, "Invalid certificate code format"),
});

export type CertificateVerificationParams = z.infer<
  typeof certificateVerificationParamsSchema
>;
