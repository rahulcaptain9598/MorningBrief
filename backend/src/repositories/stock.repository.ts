import { pool } from '../config/db';
import { TradingRecord } from '../types/brief';

export interface InstrumentRow {
  id: number;
  symbol: string;
  name: string;
  sector: string;
}

export interface WatchlistRow {
  id: number;
  symbol: string;
  name: string;
  sector: string;
  createdAt: string;
}

export interface StockRepository {
  getAllInstruments(): Promise<InstrumentRow[]>;
  getInstrumentBySymbol(symbol: string): Promise<InstrumentRow | null>;
  getWatchlist(): Promise<WatchlistRow[]>;
  addToWatchlist(instrumentId: number, symbol: string): Promise<WatchlistRow>;
  removeFromWatchlist(symbol: string): Promise<boolean>;
  getLatestTradingDate(): Promise<string | null>;
  hasDataForDate(date: string): Promise<boolean>;
  getTradingRecordsUpToDate(symbol: string, date: string, limit?: number): Promise<TradingRecord[]>;
}

export const pgStockRepository: StockRepository = {
  async getAllInstruments(): Promise<InstrumentRow[]> {
    const { rows } = await pool.query<InstrumentRow>(
      'SELECT id, symbol, name, sector FROM instruments ORDER BY symbol ASC'
    );
    return rows;
  },

  async getInstrumentBySymbol(symbol: string): Promise<InstrumentRow | null> {
    const { rows } = await pool.query<InstrumentRow>(
      'SELECT id, symbol, name, sector FROM instruments WHERE symbol = $1',
      [symbol]
    );
    return rows[0] || null;
  },

  async getWatchlist(): Promise<WatchlistRow[]> {
    const { rows } = await pool.query<WatchlistRow>(
      `SELECT w.id, w.symbol, i.name, i.sector, w.created_at AS "createdAt"
       FROM watchlist w
       JOIN instruments i ON i.id = w.instrument_id
       ORDER BY w.created_at ASC`
    );
    return rows;
  },

  async addToWatchlist(instrumentId: number, symbol: string): Promise<WatchlistRow> {
    await pool.query(
      `INSERT INTO watchlist (instrument_id, symbol)
       VALUES ($1, $2)
       ON CONFLICT (symbol) DO NOTHING`,
      [instrumentId, symbol]
    );
    const { rows } = await pool.query<WatchlistRow>(
      `SELECT w.id, w.symbol, i.name, i.sector, w.created_at AS "createdAt"
       FROM watchlist w
       JOIN instruments i ON i.id = w.instrument_id
       WHERE w.symbol = $1`,
      [symbol]
    );
    return rows[0];
  },

  async removeFromWatchlist(symbol: string): Promise<boolean> {
    const result = await pool.query('DELETE FROM watchlist WHERE symbol = $1', [symbol]);
    return (result.rowCount ?? 0) > 0;
  },

  async getLatestTradingDate(): Promise<string | null> {
    const { rows } = await pool.query<{ latest: string | null }>(
      "SELECT TO_CHAR(MAX(trading_date), 'YYYY-MM-DD') AS latest FROM daily_prices"
    );
    return rows[0]?.latest ?? null;
  },

  async hasDataForDate(date: string): Promise<boolean> {
    const { rows } = await pool.query<{ exists: boolean }>(
      'SELECT EXISTS(SELECT 1 FROM daily_prices WHERE trading_date = $1) AS exists',
      [date]
    );
    return rows[0]?.exists ?? false;
  },

  async getTradingRecordsUpToDate(
    symbol: string,
    date: string,
    limit = 30
  ): Promise<TradingRecord[]> {
    const { rows } = await pool.query<{
      tradingDate: string;
      open: string;
      high: string;
      low: string;
      close: string;
      volume: string;
    }>(
      `SELECT
         TO_CHAR(trading_date, 'YYYY-MM-DD') AS "tradingDate",
         open_price AS open,
         high_price AS high,
         low_price AS low,
         close_price AS close,
         volume
       FROM daily_prices
       WHERE symbol = $1 AND trading_date <= $2
       ORDER BY trading_date DESC
       LIMIT $3`,
      [symbol, date, limit]
    );

    return rows.map((r) => ({
      tradingDate: r.tradingDate,
      open: Number(r.open),
      high: Number(r.high),
      low: Number(r.low),
      close: Number(r.close),
      volume: Number(r.volume),
    }));
  },
};
