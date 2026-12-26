-- Full Reference Schema for Mini Morning Brief

CREATE TABLE IF NOT EXISTS schema_migrations (
    version VARCHAR(255) PRIMARY KEY,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS instruments (
    id SERIAL PRIMARY KEY,
    symbol VARCHAR(20) NOT NULL UNIQUE,
    name VARCHAR(150) NOT NULL,
    sector VARCHAR(100) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS daily_prices (
    id SERIAL PRIMARY KEY,
    instrument_id INTEGER NOT NULL REFERENCES instruments(id) ON DELETE CASCADE,
    symbol VARCHAR(20) NOT NULL,
    trading_date DATE NOT NULL,
    open_price NUMERIC(14, 4) NOT NULL CHECK (open_price >= 0),
    high_price NUMERIC(14, 4) NOT NULL CHECK (high_price >= 0),
    low_price NUMERIC(14, 4) NOT NULL CHECK (low_price >= 0),
    close_price NUMERIC(14, 4) NOT NULL CHECK (close_price >= 0),
    volume BIGINT NOT NULL CHECK (volume >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_daily_prices_date_symbol UNIQUE (trading_date, symbol),
    CONSTRAINT chk_ohlc_high_low CHECK (high_price >= low_price)
);

CREATE INDEX IF NOT EXISTS idx_daily_prices_symbol_date_desc
    ON daily_prices (symbol, trading_date DESC);

CREATE INDEX IF NOT EXISTS idx_daily_prices_trading_date
    ON daily_prices (trading_date DESC);

CREATE TABLE IF NOT EXISTS watchlist (
    id SERIAL PRIMARY KEY,
    instrument_id INTEGER NOT NULL REFERENCES instruments(id) ON DELETE CASCADE,
    symbol VARCHAR(20) NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS import_logs (
    id SERIAL PRIMARY KEY,
    file_name VARCHAR(255) NOT NULL,
    total_rows INTEGER NOT NULL DEFAULT 0,
    inserted_rows INTEGER NOT NULL DEFAULT 0,
    skipped_rows INTEGER NOT NULL DEFAULT 0,
    failed_rows INTEGER NOT NULL DEFAULT 0,
    error_details JSONB NOT NULL DEFAULT '[]'::jsonb,
    imported_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
