import { Router } from "express";
import {
  authUser,
  deleteUser,
  getUserById,
  getUserProfile,
  getUsers,
  getUsersList,
  logoutUser,
  registerUser,
  requestPasswordReset,
  resetPassword,
  updateUserById,
  updateUserProfile,
} from "../controllers/user.controller";
import { admin, protect } from "../middlewares/auth.middleware";

const router = Router();

router.post("/auth", authUser);

router
  .route("/")
  .get(protect, admin, getUsers)
  .post(protect, admin, registerUser);

router.post("/logout", protect, logoutUser);

router
  .route("/profile")
  .get(protect, getUserProfile)
  .put(protect, updateUserProfile);

router.route("/list").get(protect, getUsersList);

router
  .route("/:id")
  .get(protect, admin, getUserById)
  .put(protect, admin, updateUserById)
  .delete(protect, admin, deleteUser);

router.route("/request-password-reset").post(requestPasswordReset);
router.route("/reset-password").post(resetPassword);

export default router;
