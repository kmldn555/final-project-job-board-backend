import path from "node:path";

export const CV_MAX_SIZE = 5 * 1024 * 1024; // 5 MB

export type CvKind = "pdf" | "doc" | "docx";

export const CV_ALLOWED_EXTENSIONS = [".pdf", ".doc", ".docx"] as const;
export const CV_ALLOWED_MIME_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/octet-stream",
] as const;

const MIME_BY_EXTENSION: Record<string, string[]> = {
  ".pdf": ["application/pdf", "application/octet-stream"],
  ".doc": ["application/msword", "application/octet-stream"],
  ".docx": [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/octet-stream",
  ],
};

const OLE_SIGNATURE = Buffer.from([
  0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1,
]);
const ZIP_SIGNATURE = Buffer.from([0x50, 0x4b, 0x03, 0x04]);

export const getCvExtension = (originalName: string): string =>
  path.extname(originalName).toLowerCase();

export const isAllowedCvExtension = (extension: string): boolean =>
  (CV_ALLOWED_EXTENSIONS as readonly string[]).includes(extension);

export const isAllowedCvMime = (
  extension: string,
  mimeType: string,
): boolean => {
  const allowed = MIME_BY_EXTENSION[extension];

  return Boolean(allowed?.includes(mimeType.toLowerCase()));
};

export const detectCvKind = (buffer: Buffer): CvKind | null => {
  if (
    buffer.length >= 5 &&
    buffer.subarray(0, 5).toString("ascii") === "%PDF-" &&
    buffer.includes("%%EOF")
  ) {
    return "pdf";
  }

  if (
    buffer.length >= OLE_SIGNATURE.length &&
    buffer.subarray(0, OLE_SIGNATURE.length).equals(OLE_SIGNATURE)
  ) {
    return "doc";
  }

  if (
    buffer.length >= ZIP_SIGNATURE.length &&
    buffer.subarray(0, ZIP_SIGNATURE.length).equals(ZIP_SIGNATURE) &&
    buffer.includes("word/document.xml")
  ) {
    return "docx";
  }

  return null;
};

export const validateCvFile = (file: {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}): string | null => {
  const extension = getCvExtension(file.originalname);

  if (!isAllowedCvExtension(extension)) {
    return "Format CV harus PDF, DOC, atau DOCX";
  }

  if (!isAllowedCvMime(extension, file.mimetype)) {
    return "MIME type CV tidak sesuai dengan format file";
  }

  if (file.size <= 0 || file.buffer.length === 0) {
    return "File CV kosong atau tidak valid";
  }

  if (file.size > CV_MAX_SIZE || file.buffer.length > CV_MAX_SIZE) {
    return "Ukuran CV maksimal 5 MB";
  }

  const detected = detectCvKind(file.buffer);
  const expected = extension.slice(1) as CvKind;

  if (!detected) {
    return "Isi file CV tidak valid atau rusak";
  }

  if (detected !== expected) {
    return "Isi file CV tidak sesuai dengan ekstensi file";
  }

  return null;
};

export const sanitizeCvFileName = (originalName: string): string => {
  const baseName = path
    .basename(originalName)
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .trim();

  if (baseName.length === 0) {
    return "cv";
  }

  return baseName.slice(0, 150);
};

export const getCvFormatFromPublicId = (publicId: string): string => {
  const extension = path.extname(publicId).toLowerCase();

  return extension.length > 1 ? extension.slice(1) : "pdf";
};
