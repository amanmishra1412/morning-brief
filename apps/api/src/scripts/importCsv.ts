import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import { parse } from "csv-parse/sync";
import { PrismaClient } from "@prisma/client";

// Load environment variables from apps/api/.env
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

interface RawCsvRow {
  date?: string;
  symbol?: string;
  name?: string;
  sector?: string;
  open?: string;
  high?: string;
  low?: string;
  close?: string;
  volume?: string;
}

interface ValidatedRow {
  date: Date;
  symbol: string;
  name: string;
  sector: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

/**
 * Checks whether a string is a valid YYYY-MM-DD calendar date.
 * Returns a UTC Date object at 00:00:00Z, or null if invalid.
 */
function parseIsoDate(value: string): Date | null {
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return null;
  }

  const parsed = new Date(`${trimmed}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  // Ensure calendar rollover didn't happen (e.g. 2025-02-30 -> 2025-03-02)
  if (parsed.toISOString().slice(0, 10) !== trimmed) {
    return null;
  }

  return parsed;
}

/**
 * Validates a single CSV row. Returns either a clean ValidatedRow or a reason string.
 */
function validateRow(
  row: RawCsvRow
): { valid: true; data: ValidatedRow } | { valid: false; reason: string } {
  const dateStr = row.date?.trim() ?? "";
  const symbol = row.symbol?.trim().toUpperCase() ?? "";
  const name = row.name?.trim() ?? "";
  const sector = row.sector?.trim() ?? "";

  if (!dateStr || !symbol || !name || !sector) {
    return { valid: false, reason: "Missing required text field (date, symbol, name, or sector)" };
  }

  const date = parseIsoDate(dateStr);
  if (!date) {
    return { valid: false, reason: `Invalid date "${dateStr}" (expected YYYY-MM-DD)` };
  }

  const open = Number(row.open);
  const high = Number(row.high);
  const low = Number(row.low);
  const close = Number(row.close);
  const volume = Number(row.volume);

  if (
    !Number.isFinite(open) ||
    !Number.isFinite(high) ||
    !Number.isFinite(low) ||
    !Number.isFinite(close)
  ) {
    return { valid: false, reason: "Non-numeric OHLC price value" };
  }

  if (open <= 0 || high <= 0 || low <= 0 || close <= 0) {
    return { valid: false, reason: "OHLC prices must be greater than 0" };
  }

  if (high < low) {
    return { valid: false, reason: `High (${high}) is less than Low (${low})` };
  }

  if (!Number.isInteger(volume) || volume < 0) {
    return { valid: false, reason: `Invalid volume "${row.volume}" (expected non-negative integer)` };
  }

  return {
    valid: true,
    data: { date, symbol, name, sector, open, high, low, close, volume }
  };
}

export async function runCsvImport(csvFilePath: string): Promise<void> {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not set. Please configure apps/api/.env first.");
  }

  const resolvedPath = path.resolve(csvFilePath);
  if (!fs.existsSync(resolvedPath)) {
    throw new Error(`CSV file not found at: ${resolvedPath}`);
  }

  const fileContent = fs.readFileSync(resolvedPath, "utf-8");
  const records = parse(fileContent, {
    columns: true,
    skip_empty_lines: true,
    trim: true
  }) as RawCsvRow[];

  const prisma = new PrismaClient();
  const instrumentIdBySymbol = new Map<string, number>();

  let insertedOrUpdatedCount = 0;
  let skippedCount = 0;

  try {
    for (let i = 0; i < records.length; i++) {
      const rowNumber = i + 2; // +1 for 1-based indexing, +1 for header row
      const result = validateRow(records[i]);

      if (!result.valid) {
        skippedCount++;
        console.warn(`[SKIPPED] Row ${rowNumber}: ${result.reason}`);
        continue;
      }

      const row = result.data;

      // Cache instrument IDs in memory to avoid redundant DB round-trips
      let instrumentId = instrumentIdBySymbol.get(row.symbol);
      if (!instrumentId) {
        const instrument = await prisma.instrument.upsert({
          where: { symbol: row.symbol },
          update: { name: row.name, sector: row.sector },
          create: { symbol: row.symbol, name: row.name, sector: row.sector }
        });
        instrumentId = instrument.id;
        instrumentIdBySymbol.set(row.symbol, instrumentId);
      }

      // Upsert prevents duplicates if the script is run multiple times
      await prisma.stockPrice.upsert({
        where: {
          instrumentId_date: {
            instrumentId,
            date: row.date
          }
        },
        update: {
          open: row.open,
          high: row.high,
          low: row.low,
          close: row.close,
          volume: row.volume
        },
        create: {
          instrumentId,
          date: row.date,
          open: row.open,
          high: row.high,
          low: row.low,
          close: row.close,
          volume: row.volume
        }
      });

      insertedOrUpdatedCount++;
    }

    console.log("\n--- CSV Import Summary ---");
    console.log(`Total rows read : ${records.length}`);
    console.log(`Valid & saved   : ${insertedOrUpdatedCount}`);
    console.log(`Skipped         : ${skippedCount}`);
  } finally {
    await prisma.$disconnect();
  }
}

// Allow running directly from CLI: tsx src/scripts/importCsv.ts <path-to-csv>
if (require.main === module) {
  const fileArg = process.argv[2];
  if (!fileArg) {
    console.error("Usage: npm run import:csv -- <path-to-csv-file>");
    process.exit(1);
  }

  runCsvImport(fileArg).catch((err: unknown) => {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`Import failed: ${message}`);
    process.exit(1);
  });
}

