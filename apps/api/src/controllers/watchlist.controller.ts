import { Request, Response, NextFunction } from "express";
import { prisma } from "../db";

export async function getWatchlist(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const items = await prisma.watchlist.findMany({
      orderBy: { createdAt: "asc" },
      include: {
        instrument: {
          select: {
            id: true,
            symbol: true,
            name: true,
            sector: true
          }
        }
      }
    });

    const watchlist = items.map((item) => ({
      id: item.id,
      symbol: item.instrument.symbol,
      name: item.instrument.name,
      sector: item.instrument.sector,
      createdAt: item.createdAt
    }));

    res.json({ watchlist });
  } catch (err) {
    next(err);
  }
}

export async function addToWatchlist(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const rawSymbol = req.body?.symbol;
    if (typeof rawSymbol !== "string" || !rawSymbol.trim()) {
      res.status(400).json({ error: "A valid stock symbol is required." });
      return;
    }

    const symbol = rawSymbol.trim().toUpperCase();

    const instrument = await prisma.instrument.findUnique({
      where: { symbol }
    });

    if (!instrument) {
      res.status(404).json({ error: `Unknown stock symbol: ${symbol}` });
      return;
    }

    const existing = await prisma.watchlist.findUnique({
      where: { instrumentId: instrument.id }
    });

    if (existing) {
      res.status(409).json({ error: `${symbol} is already in your watchlist.` });
      return;
    }

    const created = await prisma.watchlist.create({
      data: { instrumentId: instrument.id }
    });

    res.status(201).json({
      item: {
        id: created.id,
        symbol: instrument.symbol,
        name: instrument.name,
        sector: instrument.sector,
        createdAt: created.createdAt
      }
    });
  } catch (err) {
    next(err);
  }
}

export async function removeFromWatchlist(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const rawSymbol = req.params.symbol;
    if (typeof rawSymbol !== "string" || !rawSymbol.trim()) {
      res.status(400).json({ error: "A valid stock symbol is required." });
      return;
    }

    const symbol = rawSymbol.trim().toUpperCase();

    const instrument = await prisma.instrument.findUnique({
      where: { symbol }
    });

    if (!instrument) {
      res.status(404).json({ error: `Stock ${symbol} is not in the watchlist.` });
      return;
    }

    const existing = await prisma.watchlist.findUnique({
      where: { instrumentId: instrument.id }
    });

    if (!existing) {
      res.status(404).json({ error: `Stock ${symbol} is not in the watchlist.` });
      return;
    }

    await prisma.watchlist.delete({
      where: { id: existing.id }
    });

    res.json({ message: `${symbol} removed from watchlist.` });
  } catch (err) {
    next(err);
  }
}

