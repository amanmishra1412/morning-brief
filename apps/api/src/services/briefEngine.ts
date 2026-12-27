export type FlagLevel = "Critical" | "Caution" | "Info";

export interface BriefFlag {
  label: string;
  level: FlagLevel;
}

export interface StockInfo {
  symbol: string;
  name: string;
  sector: string;
}

export interface DailyPriceRecord {
  date: string; // YYYY-MM-DD
  close: number;
  volume: number;
}

export interface BriefCard {
  symbol: string;
  name: string;
  sector: string;
  date: string;
  hasEnoughHistory: boolean;
  close: number | null;
  dayChangePercent: number | null;
  volumeRatio: number | null;
  prev20DayHigh: number | null;
  prev20DayLow: number | null;
  flags: BriefFlag[];
  sentence: string;
}

const FLAG_PRIORITY: Record<FlagLevel, number> = {
  Critical: 1,
  Caution: 2,
  Info: 3
};

function formatInr(amount: number): string {
  return `₹${amount.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

function generateFlags(
  dayChangePercent: number,
  volumeRatio: number,
  currentClose: number,
  prev20DayHigh: number,
  prev20DayLow: number
): BriefFlag[] {
  const flags: BriefFlag[] = [];
  const absChange = Math.abs(dayChangePercent);

  if (dayChangePercent >= 5 || dayChangePercent <= -5) {
    flags.push({ label: "Large move", level: "Critical" });
  } else if (absChange >= 2 && absChange < 5) {
    flags.push({ label: "Notable move", level: "Caution" });
  }

  if (volumeRatio >= 2.0) {
    flags.push({ label: "Volume spike", level: "Caution" });
  }

  if (currentClose > prev20DayHigh) {
    flags.push({ label: "New 20-day high", level: "Info" });
  }

  if (currentClose < prev20DayLow) {
    flags.push({ label: "New 20-day low", level: "Info" });
  }

  return flags;
}

function buildFactualSentence(
  symbol: string,
  close: number,
  dayChangePercent: number,
  volumeRatio: number
): string {
  const direction = dayChangePercent >= 0 ? "up" : "down";
  const absPercent = Math.abs(dayChangePercent).toFixed(2);
  const formattedVolumeRatio = volumeRatio.toFixed(1);

  return `${symbol} closed at ${formatInr(close)}, ${direction} ${absPercent}%, on ${formattedVolumeRatio} times its 20-day average volume.`;
}

/**
 * Builds a factual brief card for one stock on `requestedDate`.
 * `pricesUpToDate` must contain trading records for this stock with date <= requestedDate.
 */
export function buildBriefCard(
  stock: StockInfo,
  pricesUpToDate: DailyPriceRecord[],
  requestedDate: string
): BriefCard {
  const sortedPrices = [...pricesUpToDate]
    .filter((record) => record.date <= requestedDate)
    .sort((a, b) => a.date.localeCompare(b.date));

  const currentRecord = sortedPrices.find((record) => record.date === requestedDate);

  // If the stock has no trading record on the requested date or fewer than 21 records total
  if (!currentRecord || sortedPrices.length < 21) {
    return {
      symbol: stock.symbol,
      name: stock.name,
      sector: stock.sector,
      date: requestedDate,
      hasEnoughHistory: false,
      close: currentRecord ? currentRecord.close : null,
      dayChangePercent: null,
      volumeRatio: null,
      prev20DayHigh: null,
      prev20DayLow: null,
      flags: [],
      sentence: "Not enough history"
    };
  }

  // Strictly the 20 trading days before requestedDate (excluding requestedDate itself)
  const previous20Days = sortedPrices
    .filter((record) => record.date < requestedDate)
    .slice(-20);

  if (previous20Days.length < 20) {
    return {
      symbol: stock.symbol,
      name: stock.name,
      sector: stock.sector,
      date: requestedDate,
      hasEnoughHistory: false,
      close: currentRecord.close,
      dayChangePercent: null,
      volumeRatio: null,
      prev20DayHigh: null,
      prev20DayLow: null,
      flags: [],
      sentence: "Not enough history"
    };
  }

  const previousDayClose = previous20Days[previous20Days.length - 1].close;
  const dayChangePercent =
    ((currentRecord.close - previousDayClose) / previousDayClose) * 100;

  const totalPrev20Volume = previous20Days.reduce(
    (sum, record) => sum + record.volume,
    0
  );
  const avgPrev20Volume = totalPrev20Volume / 20;
  const volumeRatio =
    avgPrev20Volume > 0 ? currentRecord.volume / avgPrev20Volume : 0;

  const prev20Closes = previous20Days.map((record) => record.close);
  const prev20DayHigh = Math.max(...prev20Closes);
  const prev20DayLow = Math.min(...prev20Closes);

  const flags = generateFlags(
    dayChangePercent,
    volumeRatio,
    currentRecord.close,
    prev20DayHigh,
    prev20DayLow
  );

  const sentence = buildFactualSentence(
    stock.symbol,
    currentRecord.close,
    dayChangePercent,
    volumeRatio
  );

  return {
    symbol: stock.symbol,
    name: stock.name,
    sector: stock.sector,
    date: requestedDate,
    hasEnoughHistory: true,
    close: currentRecord.close,
    dayChangePercent,
    volumeRatio,
    prev20DayHigh,
    prev20DayLow,
    flags,
    sentence
  };
}

function getCardPriority(card: BriefCard): number {
  if (card.flags.length === 0) {
    return 4;
  }

  return Math.min(...card.flags.map((flag) => FLAG_PRIORITY[flag.level]));
}

/**
 * Sorts brief cards by highest flag priority:
 * 1. Critical, 2. Caution, 3. Info, 4. No flags.
 * Within the same priority, sorts by |dayChangePercent| descending.
 */
export function sortBriefCards(cards: BriefCard[]): BriefCard[] {
  return [...cards].sort((a, b) => {
    const priorityDiff = getCardPriority(a) - getCardPriority(b);
    if (priorityDiff !== 0) {
      return priorityDiff;
    }

    const absA = a.dayChangePercent !== null ? Math.abs(a.dayChangePercent) : -1;
    const absB = b.dayChangePercent !== null ? Math.abs(b.dayChangePercent) : -1;
    return absB - absA;
  });
}

