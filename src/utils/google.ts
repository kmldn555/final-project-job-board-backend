import { OAuth2Client } from "google-auth-library";

export const googleClientId = process.env.GOOGLE_CLIENT_ID;

if (!googleClientId) {
  throw new Error("GOOGLE_CLIENT_ID belum dikonfigurasi");
}

export const googleClient = new OAuth2Client(googleClientId);
