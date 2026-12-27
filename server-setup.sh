#!/usr/bin/env bash
set -euo pipefail

echo "[1/5] Installing backend dependencies..."
npm --prefix backend install

echo "[2/5] Building backend TypeScript..."
npm --prefix backend run build

echo "[3/5] Running PostgreSQL migrations..."
npm --prefix backend run migrate

echo "[4/5] Importing official_stocks.csv (idempotent)..."
npm --prefix backend run import -- ../database/seeds/official_stocks.csv

echo "[5/5] Starting Mini Morning Brief API..."
npm --prefix backend start
