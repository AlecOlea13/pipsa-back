import { Router } from "express";
import { login, profile, refresh } from "../controllers/auth.controller.js";
import { auth } from "../middleware/auth.js";

const router = Router();

router.post("/login",   login);
router.post("/refresh", auth, refresh);
router.get("/profile",  auth, profile);

export default router;