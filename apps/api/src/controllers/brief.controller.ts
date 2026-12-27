import { Request, Response, NextFunction } from "express";
import { generateMorningBrief, HttpError } from "../services/briefService";

export async function getBrief(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const rawDate = req.query.date;
    if (rawDate !== undefined && typeof rawDate !== "string") {
      res.status(400).json({ error: "Invalid date query parameter." });
      return;
    }

    const result = await generateMorningBrief(rawDate);
    res.json(result);
  } catch (err) {
    if (err instanceof HttpError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    next(err);
  }
}

