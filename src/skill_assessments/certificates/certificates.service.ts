import { randomInt } from "node:crypto";

import type { Prisma } from "../../generated/prisma/client.js";
import { ApiError } from "../../utils/api-error.js";
import { prisma } from "../../lib/prisma.js";
import { uploadCertificateToCloudinary } from "./utils/certificate.cloudinary.js";

// Generate certificate code dengan format JB-CERT-XXXXXXXXXX.
const generateCertificateCode = () => {
  const randomNumber = randomInt(0, 10_000_000_000)
    .toString()
    .padStart(10, "0");

  return `JB-CERT-${randomNumber}`;
};

// Certificate Issuance Service
export const issueCertificateService = async (
  tx: Prisma.TransactionClient,
  attemptId: bigint,
) => {
  // 1. Ambil attempt beserta data user dan assessment.
  const attempt = await tx.assessmentAttempt.findUnique({
    where: {
      id: attemptId,
    },
    select: {
      id: true,
      status: true,
      isPassed: true,
      submittedAt: true,

      user: {
        select: {
          id: true,
          fullName: true,
        },
      },

      assessment: {
        select: {
          id: true,
          title: true,
        },
      },
    },
  });

  if (!attempt) {
    throw new ApiError("Assessment attempt not found", 404);
  }

  // 2. Pastikan attempt sudah disubmit dan dinyatakan lulus.
  if (
    attempt.status !== "SUBMITTED" ||
    attempt.isPassed !== true ||
    !attempt.submittedAt
  ) {
    throw new ApiError(
      "Certificate can only be issued for passed assessment attempts",
      400,
    );
  }

  // 3. Pastikan nama peserta tersedia untuk sertifikat.
  const recipientName = attempt.user.fullName?.trim();

  if (!recipientName) {
    throw new ApiError(
      "User full name is required to issue a certificate",
      400,
    );
  }

  // 4. Periksa apakah sertifikat untuk attempt ini sudah tersedia.
  const existingCertificate = await tx.certificate.findUnique({
    where: {
      attemptId: attempt.id,
    },
  });

  // Jika sudah tersedia, gunakan sertifikat yang sama.
  if (existingCertificate) {
    return {
      ...existingCertificate,
      id: existingCertificate.id.toString(),
      attemptId: existingCertificate.attemptId.toString(),
      userId: existingCertificate.userId.toString(),
      assessmentId: existingCertificate.assessmentId.toString(),
    };
  }

  // 5. Generate certificate code yang belum digunakan.
  let certificateCode: string;

  do {
    certificateCode = generateCertificateCode();

    const existingCode = await tx.certificate.findUnique({
      where: {
        certificateCode,
      },
      select: {
        id: true,
      },
    });

    if (!existingCode) {
      break;
    }
  } while (true);

  // 6. Buat certificate record.
  const certificate = await tx.certificate.create({
    data: {
      certificateCode,
      attemptId: attempt.id,
      userId: attempt.user.id,
      assessmentId: attempt.assessment.id,
      recipientName,
      assessmentName: attempt.assessment.title,
    },
  });

  // 7. Kembalikan data certificate.
  return {
    ...certificate,
    id: certificate.id.toString(),
    attemptId: certificate.attemptId.toString(),
    userId: certificate.userId.toString(),
    assessmentId: certificate.assessmentId.toString(),
  };
};

// Get User Certificates
export const getUserCertificatesService = async (userId: string) => {
  const certificates = await prisma.certificate.findMany({
    where: {
      userId: BigInt(userId),
    },
    select: {
      id: true,
      certificateCode: true,
      recipientName: true,
      assessmentName: true,
      certificateUrl: true,
      issuedAt: true,

      attempt: {
        select: {
          submittedAt: true,
        },
      },

      assessment: {
        select: {
          badgeIconUrl: true,
        },
      },
    },
    orderBy: {
      issuedAt: "desc",
    },
  });

  return certificates.map((certificate) => ({
    id: certificate.id.toString(),
    certificateCode: certificate.certificateCode,
    recipientName: certificate.recipientName,
    assessmentName: certificate.assessmentName,
    badgeIconUrl: certificate.assessment.badgeIconUrl,
    certificateUrl: certificate.certificateUrl,
    issuedAt: certificate.issuedAt,
    passDate: certificate.attempt.submittedAt,
  }));
};

// Upload Certificate PDF
export const uploadCertificateService = async (
  userId: string,
  certificateId: string,
  file: Express.Multer.File | undefined,
) => {
  // 1. Pastikan file tersedia.
  if (!file) {
    throw new ApiError("Certificate PDF file is required", 400);
  }

  // 2. Validasi signature PDF.
  const pdfSignature = file.buffer.subarray(0, 5).toString("ascii");

  if (pdfSignature !== "%PDF-") {
    throw new ApiError("Invalid PDF file", 400);
  }

  // 3. Cari certificate berdasarkan ID dan pemiliknya.
  const certificate = await prisma.certificate.findFirst({
    where: {
      id: BigInt(certificateId),
      userId: BigInt(userId),
    },
    select: {
      id: true,
      certificateCode: true,
      certificateUrl: true,
    },
  });

  if (!certificate) {
    throw new ApiError("Certificate not found", 404);
  }

  // 4. Upload PDF ke Cloudinary.
  const uploadedFile = await uploadCertificateToCloudinary(
    file,
    certificate.certificateCode,
  );

  // 5. Simpan URL PDF ke database.
  const updatedCertificate = await prisma.certificate.update({
    where: {
      id: certificate.id,
    },
    data: {
      certificateUrl: uploadedFile.secureUrl,
    },
    select: {
      id: true,
      certificateCode: true,
      certificateUrl: true,
    },
  });

  // 6. Kembalikan informasi certificate.
  return {
    id: updatedCertificate.id.toString(),
    certificateCode: updatedCertificate.certificateCode,
    certificateUrl: updatedCertificate.certificateUrl,
  };
};

// Verify Public Certificate
export const verifyCertificateService = async (certificateCode: string) => {
  // 1. Cari certificate berdasarkan certificate code.
  const certificate = await prisma.certificate.findUnique({
    where: {
      certificateCode,
    },
    select: {
      certificateCode: true,
      recipientName: true,
      assessmentName: true,

      attempt: {
        select: {
          status: true,
          isPassed: true,
          submittedAt: true,
        },
      },
    },
  });

  // 2. Jika certificate tidak ditemukan.
  if (!certificate) {
    return {
      isValid: false,
    };
  }

  // 3. Pastikan attempt benar-benar sudah disubmit dan lulus.
  const isValid =
    certificate.attempt.status === "SUBMITTED" &&
    certificate.attempt.isPassed === true &&
    certificate.attempt.submittedAt !== null;

  // 4. Jika certificate tidak memenuhi persyaratan.
  if (!isValid) {
    return {
      isValid: false,
    };
  }

  // 5. Kembalikan informasi certificate.
  return {
    isValid: true,
    certificateCode: certificate.certificateCode,
    recipientName: certificate.recipientName,
    assessmentName: certificate.assessmentName,
    passDate: certificate.attempt.submittedAt,
  };
};
