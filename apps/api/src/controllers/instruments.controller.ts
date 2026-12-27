import { Request, Response, NextFunction } from "express";
import { prisma } from "../db";

export async function getInstruments(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const instruments = await prisma.instrument.findMany({
      orderBy: { symbol: "asc" },
      select: {
        id: true,
        symbol: true,
        name: true,
        sector: true
      }
    });

    res.json({ instruments });
  } catch (err) {
    next(err);
  }
}

