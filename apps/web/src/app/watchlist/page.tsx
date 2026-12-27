"use client";

import { useEffect, useState } from "react";
import {
  addWatchlistSymbol,
  fetchInstruments,
  fetchWatchlist,
  removeWatchlistSymbol,
  type Instrument,
  type WatchlistItem
} from "@/lib/api";

export default function WatchlistPage() {
  const [instruments, setInstruments] = useState<Instrument[]>([]);
  const [watchlist, setWatchlist] = useState<WatchlistItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busySymbol, setBusySymbol] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const [allInstruments, currentWatchlist] = await Promise.all([
        fetchInstruments(),
        fetchWatchlist()
      ]);
      setInstruments(allInstruments);
      setWatchlist(currentWatchlist);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load watchlist data."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleAdd(symbol: string) {
    setBusySymbol(symbol);
    setError(null);
    setSuccess(null);
    try {
      const added = await addWatchlistSymbol(symbol);
      setWatchlist((prev) => [...prev, added]);
      setSuccess(`${symbol} added to watchlist.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add stock.");
    } finally {
      setBusySymbol(null);
    }
  }

  async function handleRemove(symbol: string) {
    setBusySymbol(symbol);
    setError(null);
    setSuccess(null);
    try {
      await removeWatchlistSymbol(symbol);
      setWatchlist((prev) => prev.filter((item) => item.symbol !== symbol));
      setSuccess(`${symbol} removed from watchlist.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to remove stock.");
    } finally {
      setBusySymbol(null);
    }
  }

  const watchlistSymbols = new Set(watchlist.map((item) => item.symbol));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Watchlist
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Select the stocks you want included in your daily Morning Brief.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {success && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          {success}
        </div>
      )}

      {loading ? (
        <div className="rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-600">
          Loading stocks...
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Current Watchlist */}
          <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-semibold text-slate-900">
              Selected Watchlist ({watchlist.length})
            </h2>
            {watchlist.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">
                No stocks selected yet. Add stocks from the available list.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-slate-100">
                {watchlist.map((item) => (
                  <li
                    key={item.symbol}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {item.symbol}
                      </p>
                      <p className="text-xs text-slate-600">
                        {item.name} · {item.sector}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busySymbol === item.symbol}
                      onClick={() => handleRemove(item.symbol)}
                      className="rounded-md border border-red-200 bg-red-50 px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-50"
                    >
                      {busySymbol === item.symbol ? "Removing..." : "Remove"}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Available Instruments */}
          <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-semibold text-slate-900">
              Available Stocks ({instruments.length})
            </h2>
            {instruments.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">
                No stocks found in the database. Run the CSV import script
                first.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-slate-100">
                {instruments.map((inst) => {
                  const isAdded = watchlistSymbols.has(inst.symbol);
                  return (
                    <li
                      key={inst.symbol}
                      className="flex items-center justify-between gap-3 py-3"
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {inst.symbol}
                        </p>
                        <p className="text-xs text-slate-600">
                          {inst.name} · {inst.sector}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={isAdded || busySymbol === inst.symbol}
                        onClick={() => handleAdd(inst.symbol)}
                        className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                          isAdded
                            ? "border border-slate-200 bg-slate-100 text-slate-500 cursor-default"
                            : "bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50"
                        }`}
                      >
                        {isAdded
                          ? "Added"
                          : busySymbol === inst.symbol
                            ? "Adding..."
                            : "Add"}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

