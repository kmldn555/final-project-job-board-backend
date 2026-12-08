import { randomBytes } from "node:crypto";

export const createCompanySlug = (companyName: string) => {
  const baseSlug = companyName
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  const uniqueSuffix = randomBytes(3).toString("hex");

  return `${baseSlug}-${uniqueSuffix}`;
};
