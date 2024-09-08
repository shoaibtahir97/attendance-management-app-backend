import { Router } from "express";
import { admin, protect } from "../middlewares/auth.middleware";
import {
  createGroup,
  getGroups,
  getGroupById,
  updateGroup,
  toggleGroupStatus,
  getGroupsList,
} from "../controllers/group.controller";

const router = Router();

router.route("/").post(protect, admin, createGroup).get(protect, getGroups);
router.route("/list").get(protect, getGroupsList);

router
  .route("/:id")
  .get(protect, getGroupById)
  .put(protect, admin, updateGroup)
  .patch(protect, admin, toggleGroupStatus);

export default router;
