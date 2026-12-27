# Mini Morning Brief

A clean, beginner-friendly full-stack application that allows a single user to maintain a stock watchlist and view factual daily stock summaries (no advice, no predictions, no AI-generated text).

## Features

- **Watchlist Management:** View available stocks, add stocks to the watchlist, and remove stocks.
- **Daily Morning Brief:** View factual daily summaries for every stock in your watchlist on the latest available date or a specific `YYYY-MM-DD` date.
- **Deterministic Brief Engine:** Computes close price, day change percentage, volume ratio (vs. previous 20 trading days), and previous 20-day high/low.
- **Rule-Based Flags & Priority Sorting:**
  - **Critical (Red):** `Large move` (day change `>= 5%` or `<= -5%`)
  - **Caution (Amber):** `Notable move` (`2% <= |day change| < 5%`), `Volume spike` (volume ratio `>= 2.0`)
  - **Info (Blue):** `New 20-day high`, `New 20-day low`
  - Sorted by `Critical -> Caution -> Info -> No flags`, then by `|dayChangePercent|` descending.
- **Idempotent CSV Importer:** Validates stock rows, logs and skips invalid rows, and safely upserts into PostgreSQL without creating duplicates.

## Tech Stack

- **Frontend:** Next.js (App Router), TypeScript, Tailwind CSS
- **Backend:** Node.js, Express.js, TypeScript
- **Database:** PostgreSQL, Prisma ORM, Prisma Migrations
- **CSV Import:** `csv-parse` with Node.js + TypeScript
- **Testing:** Vitest
- **Deployment Targets:** Vercel (Frontend), Render (Backend), Neon (PostgreSQL)

## Folder Structure

```text
Mini-Morning-Brief/
├── apps/
│   ├── api/
│   │   ├── prisma/
│   │   │   └── schema.prisma
│   │   ├── src/
│   │   │   ├── controllers/
│   │   │   ├── routes/
│   │   │   ├── scripts/
│   │   │   │   └── importCsv.ts
│   │   │   ├── services/
│   │   │   │   ├── __tests__/
│   │   │   │   │   └── briefEngine.test.ts
│   │   │   │   ├── briefEngine.ts
│   │   │   │   └── briefService.ts
│   │   │   ├── db.ts
│   │   │   └── index.ts
│   │   ├── .env.example
│   │   ├── package.json
│   │   └── tsconfig.json
│   └── web/
│       ├── src/
│       │   ├── app/
│       │   │   ├── watchlist/
│       │   │   │   └── page.tsx
│       │   │   ├── layout.tsx
│       │   │   └── page.tsx
│       │   └── lib/
│       │       └── api.ts
│       ├── .env.example
│       ├── package.json
│       └── tsconfig.json
├── scripts/
│   └── import-csv.ts
├── .env.example
├── .gitignore
└── README.md
```

## Local Installation

```powershell
# 1. Install backend dependencies
cd apps/api
npm install

# 2. Install frontend dependencies
cd ../web
npm install
```

## Environment Variables

Never commit real `.env` files. Use `.env.example` as a reference.

### Backend (`apps/api/.env`)
- `PORT`: Port for the Express server (default: `4000`)
- `DATABASE_URL`: PostgreSQL connection string (e.g., from Neon or local PostgreSQL)
- `CORS_ORIGIN`: Allowed frontend origin (e.g., `http://localhost:3000` locally, or your Vercel URL in production)

### Frontend (`apps/web/.env.local`)
- `NEXT_PUBLIC_API_URL`: Base URL of the backend API (e.g., `http://localhost:4000` locally, or your Render URL in production)

## Database Setup & Prisma Migrations

1. Create a PostgreSQL database (for example, on [Neon](https://neon.tech)) and copy its connection string into `apps/api/.env` as `DATABASE_URL`.
2. Run Prisma migrations from `apps/api`:

```powershell
cd apps/api
npx prisma migrate dev --name init
```

To deploy migrations to a hosted database later:

```powershell
cd apps/api
npx prisma migrate deploy
```

## CSV Import Command

Place your downloaded CSV file locally (for example, `data/stocks.csv` in the project root, which you should not commit if it's large/temporary) and run:

```powershell
cd apps/api
npm run import:csv -- ../../data/stocks.csv
```

### How Invalid CSV Rows Are Handled

Each row in the CSV (`date, symbol, name, sector, open, high, low, close, volume`) is validated before touching the database:
1. **Missing text fields:** Rows with empty `date`, `symbol`, `name`, or `sector` are skipped.
2. **Invalid dates:** Dates must match `YYYY-MM-DD` and be valid calendar dates (e.g., `2025-02-30` is rejected).
3. **Invalid prices:** `open`, `high`, `low`, and `close` must be finite numbers `> 0`, and `high >= low`.
4. **Invalid volume:** `volume` must be a non-negative integer (`>= 0`).
5. **Logging & Idempotency:** Every skipped row is logged to the console with its row number and exact failure reason. Valid rows are saved using `prisma.instrument.upsert` and `prisma.stockPrice.upsert` (keyed by `[instrumentId, date]`), so running the script multiple times never creates duplicate records.

## Running Frontend and Backend Locally

Open two terminals:

**Terminal 1 (Backend):**
```powershell
cd apps/api
npm run dev
```

**Terminal 2 (Frontend):**
```powershell
cd apps/web
npm run dev
```

- Frontend: `http://localhost:3000`
- Backend: `http://localhost:4000`

## API Endpoints

- `GET /health` — Health check (`{ "status": "ok" }`)
- `GET /instruments` — List all available stocks
- `GET /watchlist` — List stocks currently in the watchlist
- `POST /watchlist` — Add a stock (`{ "symbol": "ALPHAENG" }`)
- `DELETE /watchlist/:symbol` — Remove a stock from the watchlist
- `GET /brief?date=YYYY-MM-DD` — Generate sorted morning brief cards (`date` defaults to the latest available trading date)

## Running Tests

Unit tests for the Brief Engine (calculations, flags, insufficient history, and sorting) use **Vitest**:

```powershell
cd apps/api
npm test
```

## Design Decisions

- **Pure Brief Engine (`briefEngine.ts`):** Separated calculation and sorting logic from database queries so it can be unit-tested deterministically without a live database.
- **Trading-day windowing:** The 20-day lookback strictly uses the previous 20 trading-day records for that specific stock (`date < requestedDate`), never assuming calendar days are trading days.
- **Single-user simplicity:** No authentication or `users` table; one shared `watchlist` table keeps the schema and API focused.
- **`@db.Date` column type:** Stores pure dates without time-of-day/timezone drift.

## Limitations

- Single shared watchlist (no multi-user support).
- CSV import runs via CLI rather than a web upload UI.
- Assumes `stock_prices` volume fits within a 32-bit signed integer (`Int`).

## Possible Improvements

- Add pagination or search/filter on the Watchlist page for large instrument lists.
- Add integration tests for Express routes using Supertest and a test database.
- Add an admin/CLI command to export the daily brief as JSON or Markdown.
