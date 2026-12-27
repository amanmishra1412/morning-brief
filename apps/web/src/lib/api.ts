export interface Instrument {
  id: number;
  symbol: string;
  name: string;
  sector: string;
}

export interface WatchlistItem {
  id: number;
  symbol: string;
  name: string;
  sector: string;
  createdAt: string;
}

export type FlagLevel = "Critical" | "Caution" | "Info";

export interface BriefFlag {
  label: string;
  level: FlagLevel;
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

export interface BriefResponse {
  date: string;
  cards: BriefCard[];
}

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

async function parseJsonOrThrow<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      typeof data?.error === "string"
        ? data.error
        : `Request failed with status ${res.status}`;
    throw new Error(message);
  }
  return data as T;
}

export async function fetchInstruments(): Promise<Instrument[]> {
  const res = await fetch(`${API_BASE_URL}/instruments`, {
    cache: "no-store"
  });
  const data = await parseJsonOrThrow<{ instruments: Instrument[] }>(res);
  return data.instruments;
}

export async function fetchWatchlist(): Promise<WatchlistItem[]> {
  const res = await fetch(`${API_BASE_URL}/watchlist`, {
    cache: "no-store"
  });
  const data = await parseJsonOrThrow<{ watchlist: WatchlistItem[] }>(res);
  return data.watchlist;
}

export async function addWatchlistSymbol(symbol: string): Promise<WatchlistItem> {
  const res = await fetch(`${API_BASE_URL}/watchlist`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ symbol })
  });
  const data = await parseJsonOrThrow<{ item: WatchlistItem }>(res);
  return data.item;
}

export async function removeWatchlistSymbol(symbol: string): Promise<void> {
  const res = await fetch(
    `${API_BASE_URL}/watchlist/${encodeURIComponent(symbol)}`,
    { method: "DELETE" }
  );
  await parseJsonOrThrow<{ message: string }>(res);
}

export async function fetchBrief(date?: string): Promise<BriefResponse> {
  const query = date ? `?date=${encodeURIComponent(date)}` : "";
  const res = await fetch(`${API_BASE_URL}/brief${query}`, {
    cache: "no-store"
  });
  return parseJsonOrThrow<BriefResponse>(res);
}

