"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { fetchBrief, type BriefCard, type FlagLevel } from "@/lib/api";

function getFlagBadgeClass(level: FlagLevel): string {
  switch (level) {
    case "Critical":
      return "bg-red-100 text-red-800 border-red-200";
    case "Caution":
      return "bg-amber-100 text-amber-800 border-amber-200";
    case "Info":
      return "bg-blue-100 text-blue-800 border-blue-200";
  }
}

function formatPrice(value: number | null): string {
  if (value === null) return "—";
  return `₹${value.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

export default function MorningBriefPage() {
  const [dateInput, setDateInput] = useState("");
  const [activeDate, setActiveDate] = useState<string | null>(null);
  const [cards, setCards] = useState<BriefCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadBrief(selectedDate?: string) {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchBrief(selectedDate || undefined);
      setActiveDate(data.date);
      setDateInput(data.date);
      setCards(data.cards);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load morning brief."
      );
      setCards([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadBrief();
  }, []);

  function handleDateSubmit(e: React.FormEvent) {
    e.preventDefault();
    loadBrief(dateInput.trim() || undefined);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Morning Brief
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {activeDate
              ? `Showing factual summary for ${activeDate}`
              : "Factual daily summary for your watchlist"}
          </p>
        </div>

        <form onSubmit={handleDateSubmit} className="flex items-center gap-2">
          <label htmlFor="brief-date" className="sr-only">
            Brief date
          </label>
          <input
            id="brief-date"
            type="date"
            value={dateInput}
            onChange={(e) => setDateInput(e.target.value)}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-800 transition-colors"
          >
            Load
          </button>
        </form>
      </div>

      {loading && (
        <div className="rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-600">
          Loading morning brief...
        </div>
      )}

      {!loading && error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </div>
      )}

      {!loading && !error && cards.length === 0 && (
        <div className="rounded-lg border border-slate-200 bg-white p-6 text-center">
          <p className="text-sm text-slate-600">
            Your watchlist is empty. Add stocks to see their daily brief.
          </p>
          <Link
            href="/watchlist"
            className="mt-3 inline-block rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            Go to Watchlist
          </Link>
        </div>
      )}

      {!loading && !error && cards.length > 0 && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {cards.map((card) => {
            const isPositive =
              card.dayChangePercent !== null && card.dayChangePercent >= 0;

            return (
              <article
                key={card.symbol}
                className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-semibold text-slate-900">
                        {card.symbol}
                      </h2>
                      <p className="text-sm text-slate-600">{card.name}</p>
                    </div>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                      {card.sector}
                    </span>
                  </div>

                  {card.flags.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {card.flags.map((flag) => (
                        <span
                          key={flag.label}
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${getFlagBadgeClass(
                            flag.level
                          )}`}
                        >
                          {flag.label}
                        </span>
                      ))}
                    </div>
                  )}

                  {!card.hasEnoughHistory ? (
                    <div className="mt-4 rounded-md border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
                      Not enough history
                      {card.close !== null && (
                        <span className="ml-2 text-slate-500">
                          (Close: {formatPrice(card.close)})
                        </span>
                      )}
                    </div>
                  ) : (
                    <>
                      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                        <div className="rounded-md bg-slate-50 p-2.5">
                          <dt className="text-xs text-slate-500">Close Price</dt>
                          <dd className="mt-0.5 font-semibold text-slate-900">
                            {formatPrice(card.close)}
                          </dd>
                        </div>

                        <div className="rounded-md bg-slate-50 p-2.5">
                          <dt className="text-xs text-slate-500">Day Change</dt>
                          <dd
                            className={`mt-0.5 font-semibold ${
                              isPositive ? "text-emerald-700" : "text-red-700"
                            }`}
                          >
                            {card.dayChangePercent !== null
                              ? `${isPositive ? "+" : ""}${card.dayChangePercent.toFixed(2)}%`
                              : "—"}
                          </dd>
                        </div>

                        <div className="rounded-md bg-slate-50 p-2.5">
                          <dt className="text-xs text-slate-500">
                            Volume Ratio
                          </dt>
                          <dd className="mt-0.5 font-semibold text-slate-900">
                            {card.volumeRatio !== null
                              ? `${card.volumeRatio.toFixed(2)}x`
                              : "—"}
                          </dd>
                        </div>

                        <div className="rounded-md bg-slate-50 p-2.5">
                          <dt className="text-xs text-slate-500">
                            Prev 20D Range
                          </dt>
                          <dd className="mt-0.5 font-semibold text-slate-900">
                            {formatPrice(card.prev20DayLow)} –{" "}
                            {formatPrice(card.prev20DayHigh)}
                          </dd>
                        </div>
                      </dl>

                      <p className="mt-4 border-t border-slate-100 pt-3 text-sm text-slate-700">
                        {card.sentence}
                      </p>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
