import express from "express";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { validate } from "../middlewares/validator.middleware.js";
import { profilePhotoUpload } from "../middlewares/upload.middleware.js";
import {
  getMyProfileController,
  removeProfilePhotoController,
  updateMyProfileController,
  uploadProfilePhotoController,
} from "../controllers/profile.controller.js";
import { updateProfileSchema } from "../validations/profile.validation.js";

const profileRoutes = express.Router();

// Semua endpoint profil hanya untuk akun yang sedang login (akun sendiri).
profileRoutes.use(authMiddleware);

profileRoutes.get("/", getMyProfileController);
profileRoutes.patch("/", validate(updateProfileSchema), updateMyProfileController);
profileRoutes.post("/photo", profilePhotoUpload, uploadProfilePhotoController);
profileRoutes.delete("/photo", removeProfilePhotoController);

export default profileRoutes;
