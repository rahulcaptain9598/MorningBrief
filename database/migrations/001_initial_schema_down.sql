-- Rollback Migration: 001_initial_schema_down.sql

DROP TABLE IF EXISTS import_logs;
DROP TABLE IF EXISTS watchlist;
DROP INDEX IF EXISTS idx_daily_prices_trading_date;
DROP INDEX IF EXISTS idx_daily_prices_symbol_date_desc;
DROP TABLE IF EXISTS daily_prices;
DROP TABLE IF EXISTS instruments;
