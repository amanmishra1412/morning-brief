import { describe, expect, it } from "vitest";
import {
  buildBriefCard,
  sortBriefCards,
  type DailyPriceRecord,
  type StockInfo
} from "../briefEngine";

const sampleStock: StockInfo = {
  symbol: "ALPHAENG",
  name: "Alpha Engineering Ltd",
  sector: "Engineering"
};

/**
 * Generates 20 previous trading days (2026-01-01 to 2026-01-20)
 * with customizable close prices and volumes.
 */
function makePrevious20Days(
  closes?: number[],
  volumes?: number[]
): DailyPriceRecord[] {
  const records: DailyPriceRecord[] = [];
  for (let i = 0; i < 20; i++) {
    const day = String(i + 1).padStart(2, "0");
    records.push({
      date: `2026-01-${day}`,
      close: closes ? closes[i] : 100,
      volume: volumes ? volumes[i] : 1000
    });
  }
  return records;
}

describe("briefEngine", () => {
  it("calculates positive day change percentage and volume ratio accurately", () => {
    const prev20 = makePrevious20Days();
    const current: DailyPriceRecord = {
      date: "2026-01-21",
      close: 103.2,
      volume: 2600
    };

    const card = buildBriefCard(sampleStock, [...prev20, current], "2026-01-21");

    expect(card.hasEnoughHistory).toBe(true);
    expect(card.close).toBe(103.2);
    expect(card.dayChangePercent).toBeCloseTo(3.2, 5);
    expect(card.volumeRatio).toBeCloseTo(2.6, 5);
    expect(card.sentence).toContain("ALPHAENG closed at ₹103.20, up 3.20%, on 2.6 times its 20-day average volume.");
  });

  it("calculates negative day change percentage accurately", () => {
    const prev20 = makePrevious20Days();
    const current: DailyPriceRecord = {
      date: "2026-01-21",
      close: 96.5,
      volume: 1000
    };

    const card = buildBriefCard(sampleStock, [...prev20, current], "2026-01-21");

    expect(card.dayChangePercent).toBeCloseTo(-3.5, 5);
    expect(card.sentence).toContain("down 3.50%");
  });

  it("calculates previous 20-day high and low excluding the current brief date", () => {
    const closes = Array.from({ length: 20 }, (_, i) => 100 + i); // 100 .. 119
    const prev20 = makePrevious20Days(closes);
    // Current close is higher than 119, but prev20DayHigh must still be 119
    const current: DailyPriceRecord = {
      date: "2026-01-21",
      close: 130,
      volume: 1000
    };

    const card = buildBriefCard(sampleStock, [...prev20, current], "2026-01-21");

    expect(card.prev20DayHigh).toBe(119);
    expect(card.prev20DayLow).toBe(100);
  });

  it("triggers Large move (Critical) flag for >= 5% or <= -5% move", () => {
    const prev20 = makePrevious20Days();

    const upCard = buildBriefCard(
      sampleStock,
      [...prev20, { date: "2026-01-21", close: 105, volume: 1000 }],
      "2026-01-21"
    );
    expect(upCard.flags).toContainEqual({ label: "Large move", level: "Critical" });

    const downCard = buildBriefCard(
      sampleStock,
      [...prev20, { date: "2026-01-21", close: 94.5, volume: 1000 }],
      "2026-01-21"
    );
    expect(downCard.flags).toContainEqual({ label: "Large move", level: "Critical" });
  });

  it("triggers Notable move (Caution) flag for >= 2% and < 5% absolute move", () => {
    const prev20 = makePrevious20Days();

    const upCard = buildBriefCard(
      sampleStock,
      [...prev20, { date: "2026-01-21", close: 102.5, volume: 1000 }],
      "2026-01-21"
    );
    expect(upCard.flags).toContainEqual({ label: "Notable move", level: "Caution" });

    const downCard = buildBriefCard(
      sampleStock,
      [...prev20, { date: "2026-01-21", close: 97.5, volume: 1000 }],
      "2026-01-21"
    );
    expect(downCard.flags).toContainEqual({ label: "Notable move", level: "Caution" });
  });

  it("triggers Volume spike (Caution) flag when volume ratio >= 2.0", () => {
    const prev20 = makePrevious20Days();
    const card = buildBriefCard(
      sampleStock,
      [...prev20, { date: "2026-01-21", close: 100.5, volume: 2000 }],
      "2026-01-21"
    );

    expect(card.flags).toContainEqual({ label: "Volume spike", level: "Caution" });
  });

  it("triggers New 20-day high (Info) flag when close > prev 20-day high", () => {
    const prev20 = makePrevious20Days();
    const card = buildBriefCard(
      sampleStock,
      [...prev20, { date: "2026-01-21", close: 101, volume: 1000 }],
      "2026-01-21"
    );

    expect(card.flags).toContainEqual({ label: "New 20-day high", level: "Info" });
  });

  it("triggers New 20-day low (Info) flag when close < prev 20-day low", () => {
    const prev20 = makePrevious20Days();
    const card = buildBriefCard(
      sampleStock,
      [...prev20, { date: "2026-01-21", close: 99, volume: 1000 }],
      "2026-01-21"
    );

    expect(card.flags).toContainEqual({ label: "New 20-day low", level: "Info" });
  });

  it("returns Not enough history and no flags when fewer than 21 records exist", () => {
    const only19Prev = makePrevious20Days().slice(0, 19);
    const current: DailyPriceRecord = {
      date: "2026-01-21",
      close: 120,
      volume: 5000
    };

    const card = buildBriefCard(sampleStock, [...only19Prev, current], "2026-01-21");

    expect(card.hasEnoughHistory).toBe(false);
    expect(card.flags).toEqual([]);
    expect(card.dayChangePercent).toBeNull();
    expect(card.volumeRatio).toBeNull();
    expect(card.prev20DayHigh).toBeNull();
    expect(card.prev20DayLow).toBeNull();
    expect(card.sentence).toBe("Not enough history");
  });

  it("sorts cards by Critical > Caution > Info > No flags, then abs day change descending", () => {
    const prev20 = makePrevious20Days();

    const criticalCard = buildBriefCard(
      { ...sampleStock, symbol: "CRIT" },
      [...prev20, { date: "2026-01-21", close: 106, volume: 1000 }],
      "2026-01-21"
    );

    const cautionHighMove = buildBriefCard(
      { ...sampleStock, symbol: "CAUT_HIGH" },
      [...prev20, { date: "2026-01-21", close: 96, volume: 1000 }], // -4%
      "2026-01-21"
    );

    const cautionLowMove = buildBriefCard(
      { ...sampleStock, symbol: "CAUT_LOW" },
      [...prev20, { date: "2026-01-21", close: 102.1, volume: 1000 }], // +2.1%
      "2026-01-21"
    );

    const infoCard = buildBriefCard(
      { ...sampleStock, symbol: "INFO" },
      [...prev20, { date: "2026-01-21", close: 101, volume: 1000 }], // +1%, new 20d high
      "2026-01-21"
    );

    const noFlagCard = buildBriefCard(
      { ...sampleStock, symbol: "NONE" },
      [...prev20, { date: "2026-01-21", close: 100, volume: 1000 }], // 0%, no flags
      "2026-01-21"
    );

    const sorted = sortBriefCards([
      noFlagCard,
      infoCard,
      cautionLowMove,
      criticalCard,
      cautionHighMove
    ]);

    expect(sorted.map((c) => c.symbol)).toEqual([
      "CRIT",
      "CAUT_HIGH",
      "CAUT_LOW",
      "INFO",
      "NONE"
    ]);
  });
});

