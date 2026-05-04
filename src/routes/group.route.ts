import { Router } from "express";
import { admin, protect } from "../middlewares/auth.middleware";
import {
  createGroup,
  getGroups,
  getGroupById,
  getGroupsList,
  getMergeEligibility,
  mergeGroups,
  toggleGroupStatus,
  updateGroup,
} from "../controllers/group.controller";

const router = Router();

router.route("/").post(protect, admin, createGroup).get(protect, getGroups);
router.route("/list").get(protect, getGroupsList);
router.post("/merge", protect, admin, mergeGroups);
router.get("/:id/merge-eligibility", protect, admin, getMergeEligibility);

router
  .route("/:id")
  .get(protect, getGroupById)
  .put(protect, admin, updateGroup)
  .patch(protect, admin, toggleGroupStatus);

export default router;
