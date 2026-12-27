import { prisma } from "../db";
import {
  buildBriefCard,
  sortBriefCards,
  type BriefCard
} from "./briefEngine";

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function parseIsoDate(value: string): Date | null {
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return null;
  }

  const parsed = new Date(`${trimmed}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  if (parsed.toISOString().slice(0, 10) !== trimmed) {
    return null;
  }

  return parsed;
}

export async function generateMorningBrief(
  requestedDateParam?: string
): Promise<{ date: string; cards: BriefCard[] }> {
  let targetDateObj: Date;
  let targetDateStr: string;

  if (requestedDateParam !== undefined) {
    const parsed = parseIsoDate(requestedDateParam);
    if (!parsed) {
      throw new HttpError(
        400,
        "Invalid date format. Please use YYYY-MM-DD (e.g., 2026-01-21)."
      );
    }
    targetDateObj = parsed;
    targetDateStr = requestedDateParam.trim();
  } else {
    const latestPrice = await prisma.stockPrice.findFirst({
      orderBy: { date: "desc" },
      select: { date: true }
    });

    if (!latestPrice) {
      throw new HttpError(
        404,
        "No stock price data is available yet. Please import the CSV first."
      );
    }

    targetDateObj = latestPrice.date;
    targetDateStr = latestPrice.date.toISOString().slice(0, 10);
  }

  // Verify at least one price record exists on targetDate
  const dataExistsForDate = await prisma.stockPrice.findFirst({
    where: { date: targetDateObj },
    select: { id: true }
  });

  if (!dataExistsForDate) {
    throw new HttpError(
      404,
      `No stock price data exists for date ${targetDateStr}.`
    );
  }

  const watchlistItems = await prisma.watchlist.findMany({
    include: {
      instrument: {
        include: {
          prices: {
            where: {
              date: { lte: targetDateObj }
            },
            orderBy: { date: "asc" },
            select: {
              date: true,
              close: true,
              volume: true
            }
          }
        }
      }
    }
  });

  const cards = watchlistItems.map((item) => {
    const { instrument } = item;
    const priceRecords = instrument.prices.map((p) => ({
      date: p.date.toISOString().slice(0, 10),
      close: p.close,
      volume: p.volume
    }));

    return buildBriefCard(
      {
        symbol: instrument.symbol,
        name: instrument.name,
        sector: instrument.sector
      },
      priceRecords,
      targetDateStr
    );
  });

  return {
    date: targetDateStr,
    cards: sortBriefCards(cards)
  };
}

