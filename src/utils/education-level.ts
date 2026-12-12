export const EDUCATION_LEVELS = [
  "SD",
  "SMP",
  "SMA",
  "SMK",
  "D3",
  "S1",
  "S2",
  "S3",
] as const;

export type EducationLevel = (typeof EDUCATION_LEVELS)[number];
