import { Router } from "express";
import { getInstruments } from "../controllers/instruments.controller";

const router = Router();

router.get("/", getInstruments);

export default router;

