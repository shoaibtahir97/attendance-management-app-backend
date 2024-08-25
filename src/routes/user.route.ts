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
// import { upload } from "../middlewares/multer.middleware";

const router = Router();

// router.route("/register").post(
//   // upload.fields([{ name: "avatar", maxCount: 1 }]),
//   registerUser
// );
router.post("/login", authUser);

router.route("/").post(registerUser).get(getUsers);

router.post("/logout", logoutUser);

router.route("/profile").get(getUserProfile).put(updateUserProfile);

router.route("/:id").get(getUserById).put(updateUserById).delete(deleteUser);

export default router;
