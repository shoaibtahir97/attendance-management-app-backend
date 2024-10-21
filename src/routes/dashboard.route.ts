import { getDashboard } from "../controllers/dashboard.controller";
import Router from "express";
import { protect } from "../middlewares/auth.middleware";

const router = Router();

router.route("/").get(protect, getDashboard);

export default router;
