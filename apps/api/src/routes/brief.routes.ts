import { Router } from "express";
import { getBrief } from "../controllers/brief.controller";

const router = Router();

router.get("/", getBrief);

export default router;

