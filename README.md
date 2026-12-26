# Mini Morning Brief

A factual daily stock market brief and watchlist web application built with React, TypeScript, Express.js, and PostgreSQL.

> **Disclaimer:** This is a factual information application only. It never generates Buy/Sell/Hold recommendations, price targets, future predictions, or AI-generated financial opinions. All outputs are deterministic calculations from imported fictional CSV data.

---

## Features

- **Idempotent Node.js + TypeScript CSV Importer:** Validates headers, dates, symbols, OHLC relationships, and volumes; logs invalid rows; safely skips duplicates via `ON CONFLICT (trading_date, symbol) DO NOTHING`.
- **Watchlist Management:** Search available instruments, add stocks, remove stocks, and prevent duplicate entries.
- **Brief Engine:** Calculates Close Price, Day Change %, 20-Day Volume Ratio, Previous 20-Trading-Day High & Low, rule-based flags, deterministic sorting, and template-based factual sentences.
- **Daily Brief Dashboard:** Responsive UI with date picker, color-coded severity badges (`Critical`, `Caution`, `Info`), and clear handling of insufficient history (`Not enough history`).

---

## Technology Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, React Router, Axios, Lucide React
- **Backend:** Node.js, Express.js, TypeScript, Zod, PostgreSQL (`pg`)
- **Database:** PostgreSQL 16 with SQL migrations
- **CSV Importer:** Node.js, TypeScript, `csv-parse`, `pg`
- **Testing:** Vitest, Supertest
- **DevOps:** Docker, Docker Compose

---

## Folder Structure

```text
mini-morning-brief/
├── backend/
│   ├── src/
│   │   ├── config/         # env & PostgreSQL pool
│   │   ├── controllers/    # HTTP request/response handlers
│   │   ├── db/             # SQL migration runner
│   │   ├── middleware/     # Centralized error handler
│   │   ├── repositories/   # PostgreSQL queries
│   │   ├── routes/         # Express routes
│   │   ├── services/       # Brief Engine & BriefService
│   │   ├── types/          # TypeScript interfaces
│   │   ├── validators/     # Zod schemas
│   │   ├── app.ts
│   │   └── server.ts
│   ├── tests/              # Brief Engine & Supertest API tests
│   ├── Dockerfile
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/     # Layout, FlagBadge
│   │   ├── pages/          # BriefDashboardPage, WatchlistPage
│   │   ├── services/       # Axios API client
│   │   └── types/
│   ├── Dockerfile
│   └── package.json
├── importer/
│   ├── data/               # Fictional sample_stocks.csv
│   ├── src/                # import_data.py
│   ├── tests/              # Pytest unit tests
│   └── requirements.txt
├── database/
│   ├── migrations/         # 001_initial_schema.sql & _down.sql
│   └── schema.sql
├── docker-compose.yml
├── .env.example
└── README.md
```

---

## Prerequisites

- **Node.js** >= 20
- **npm** >= 10
- **PostgreSQL** >= 15 (or **Docker** + **Docker Compose**)

---

## Environment Variables

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

| Variable | Description | Default |
|---|---|---|
| `POSTGRES_USER` | PostgreSQL username | `mini_brief_user` |
| `POSTGRES_PASSWORD` | PostgreSQL password | `mini_brief_password` |
| `POSTGRES_DB` | Database name | `mini_brief` |
| `DATABASE_URL` | Full PostgreSQL connection string | `postgresql://mini_brief_user:mini_brief_password@localhost:5432/mini_brief` |
| `PORT` | Backend API port | `4000` |
| `CORS_ORIGIN` | Allowed frontend origin | `http://localhost:5173` |
| `VITE_API_BASE_URL` | Backend API URL for frontend | `http://localhost:4000` |

---

## Quick Start with Docker

```bash
docker compose up --build
```

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:4000`
- PostgreSQL: `localhost:5432`

---

## Local Setup (Without Docker)

1. **Install dependencies:**
   ```bash
   npm --prefix backend install
   npm --prefix frontend install
   ```
2. **Run database migrations:**
   ```bash
   npm --prefix backend run migrate
   # Rollback latest migration:
   npm --prefix backend run migrate -- down
   ```
3. **Import fictional sample CSV data:**
   ```bash
   npm --prefix backend run import -- ../database/seeds/official_stocks.csv
   ```
4. **Start backend & frontend:**
   ```bash
   npm --prefix backend run dev
   npm --prefix frontend run dev
   ```

---

## CSV Importer & Bad-Row Policy

- **Duplicate Policy:** Deterministic **first-valid-occurrence-wins** enforced at the database level via `UNIQUE (trading_date, symbol)` and `INSERT ... ON CONFLICT (trading_date, symbol) DO NOTHING`.
- **Bad Rows:** Rows with missing fields, invalid `YYYY-MM-DD` dates, non-numeric prices/volumes, negative values, or `high < low` are skipped, logged with row number and reason, and recorded in `import_logs`.

---

## Business Logic, Flags & Sorting

- **History Requirement:** At least **21 trading days** (selected brief date + 20 prior trading records). Otherwise displays `"Not enough history"` with no flags.
- **Day Change %:** `((Current Close - Previous Close) / Previous Close) * 100`
- **Volume Ratio:** `Current Volume / Average Volume of Previous 20 Trading Days`
- **Flags:**
  - `Large move` (`Critical`): `|Day Change %| >= 5`
  - `Notable move` (`Caution`): `2 <= |Day Change %| < 5`
  - `Volume spike` (`Caution`): `Volume Ratio >= 2.0`
  - `New 20-day high` (`Info`): `Close > Previous 20-Day High` (strict)
  - `New 20-day low` (`Info`): `Close < Previous 20-Day Low` (strict)
- **Sorting:** `Critical` > `Caution` > `Info` > `No flags`, then `|Day Change %|` descending.

---

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/health` | Health check |
| `GET` | `/instruments` | List all available stocks |
| `GET` | `/watchlist` | List current watchlist |
| `POST` | `/watchlist` | Add stock (`{"symbol": "ALPHAENG"}`) |
| `DELETE` | `/watchlist/:symbol` | Remove stock from watchlist |
| `GET` | `/brief?date=YYYY-MM-DD` | Daily brief (defaults to latest date) |

### Example Error Response (`404 Not Found`)
```json
{
  "success": false,
  "message": "Unknown stock symbol"
}
```

---

## Running Tests

```bash
# Backend unit, CSV importer, and Supertest API tests
npm --prefix backend test
```

---

## Deployment

- **Frontend (Vercel):** Set Root Directory to `frontend`, Build Command `npm run build`, Output Directory `dist`, and environment variable `VITE_API_BASE_URL` pointing to your hosted backend HTTPS URL.
- **Backend (Render / Railway):** Set Root Directory to `backend`, Build Command `npm install && npm run build`, Start Command `npm start`, and configure `DATABASE_URL` and `CORS_ORIGIN`.
