import { Router } from "express";
import { issueWarningLetters } from "../controllers/warningletter.controller";
import { admin, protect } from "../middlewares/auth.middleware";

const router = Router();

router.post("/", protect, admin, issueWarningLetters);

export default router;
