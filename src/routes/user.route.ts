import { Router } from "express";
import {
  authUser,
  registerUser,
  logoutUser,
  getUserProfile,
  updateUserProfile,
  getUsers,
  getUserById,
  updateUserById,
  deleteUser,
  getUsersList,
} from "../controllers/user.controller";
import { protect, admin } from "../middlewares/auth.middleware";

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

export default router;
