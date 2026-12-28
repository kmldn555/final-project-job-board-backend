import express from "express";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { validate } from "../middlewares/validator.middleware.js";
import { profilePhotoUpload } from "../middlewares/upload.middleware.js";
import {
  deleteMyAccountController,
  getMyProfileController,
  removeProfilePhotoController,
  updateMyProfileController,
  uploadProfilePhotoController,
} from "../controllers/profile.controller.js";
import { updateProfileSchema } from "../validators/profile.validation.js";

const profileRoutes = express.Router();

// Semua endpoint profil hanya untuk akun yang sedang login (akun sendiri).
profileRoutes.use(authMiddleware);

profileRoutes.get("/", getMyProfileController);
profileRoutes.patch(
  "/",
  validate(updateProfileSchema),
  updateMyProfileController,
);
profileRoutes.post("/photo", profilePhotoUpload, uploadProfilePhotoController);
profileRoutes.delete("/photo", removeProfilePhotoController);
// Soft delete akun sendiri (khusus role USER; role lain ditolak di service).
profileRoutes.delete("/", deleteMyAccountController);

export default profileRoutes;
