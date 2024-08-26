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
} from "../controllers/user.controller";
import { protect, admin } from "../middlewares/auth.middleware";
// import { upload } from "../middlewares/multer.middleware";

const router = Router();

// router.route("/register").post(
//   // upload.fields([{ name: "avatar", maxCount: 1 }]),
//   registerUser
// );

router.post("/auth", authUser);

router.route("/").post(registerUser).get(protect, admin, getUsers);

router.post("/logout", protect, logoutUser);

router
  .route("/profile")
  .get(protect, getUserProfile)
  .put(protect, updateUserProfile);

router
  .route("/:id")
  .get(protect, admin, getUserById)
  .put(protect, admin, updateUserById)
  .delete(protect, admin, deleteUser);

export default router;
