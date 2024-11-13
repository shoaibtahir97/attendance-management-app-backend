import { Router } from "express";
import { issueWarningLetter } from "../controllers/warningletter.controller";
import { admin, protect } from "../middlewares/auth.middleware";

const router = Router();

router.post("/", protect, admin, issueWarningLetter);

export default router;
