import { Gender } from "../generated/prisma/enums.js";

export type ProfileRow = {
  birthPlace: string | null;
  birthDate: Date | null;
  gender: Gender | null;
  educationLevel: string | null;
  address: string | null;
  city: string | null;
  latitude: unknown;
  longitude: unknown;
};

export type UserRow = {
  id: bigint;
  fullName: string | null;
  email: string;
  phone: string | null;
  profilePic: string | null;
  role: "USER" | "ADMIN" | "DEVELOPER";
  isEmailVerified: boolean;
  userProfile: ProfileRow | null;
};
