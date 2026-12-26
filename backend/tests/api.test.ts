import request from 'supertest';
import { describe, it, expect, beforeEach } from 'vitest';
import { createApp } from '../src/app';
import { InstrumentRow, StockRepository, WatchlistRow } from '../src/repositories/stock.repository';
import { TradingRecord } from '../src/types/brief';

function createMockRepo(): StockRepository {
  const instruments: InstrumentRow[] = [
    { id: 1, symbol: 'ALPHAENG', name: 'Alpha Engineering Ltd', sector: 'Capital Goods' },
    { id: 2, symbol: 'BETATECH', name: 'Beta Technologies Ltd', sector: 'IT Services' },
  ];
  let watchlist: WatchlistRow[] = [];

  const records: TradingRecord[] = [];
  for (let i = 1; i <= 21; i++) {
    const day = String(i).padStart(2, '0');
    records.push({
      tradingDate: `2026-11-${day}`,
      open: 1000,
      high: 1010,
      low: 990,
      close: i === 21 ? 1060 : 1000,
      volume: i === 21 ? 250000 : 100000,
    });
  }

  return {
    async getAllInstruments() {
      return instruments;
    },
    async getInstrumentBySymbol(symbol: string) {
      return instruments.find((i) => i.symbol === symbol) || null;
    },
    async getWatchlist() {
      return watchlist;
    },
    async addToWatchlist(instrumentId: number, symbol: string) {
      const existing = watchlist.find((w) => w.symbol === symbol);
      if (existing) return existing;
      const inst = instruments.find((i) => i.id === instrumentId)!;
      const entry: WatchlistRow = {
        id: watchlist.length + 1,
        symbol: inst.symbol,
        name: inst.name,
        sector: inst.sector,
        createdAt: new Date().toISOString(),
      };
      watchlist.push(entry);
      return entry;
    },
    async removeFromWatchlist(symbol: string) {
      const before = watchlist.length;
      watchlist = watchlist.filter((w) => w.symbol !== symbol);
      return watchlist.length < before;
    },
    async getLatestTradingDate() {
      return '2026-11-21';
    },
    async hasDataForDate(date: string) {
      return date === '2026-11-21';
    },
    async getTradingRecordsUpToDate() {
      return [...records].reverse();
    },
  };
}

describe('Backend REST API', () => {
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    app = createApp(createMockRepo());
  });

  it('GET /health returns ok', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('GET /instruments returns available stocks', async () => {
    const res = await request(app).get('/instruments');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveLength(2);
  });

  it('POST /watchlist adds a valid stock and prevents duplicates', async () => {
    const res1 = await request(app).post('/watchlist').send({ symbol: 'ALPHAENG' });
    expect(res1.status).toBe(201);
    expect(res1.body.data.symbol).toBe('ALPHAENG');

    const res2 = await request(app).post('/watchlist').send({ symbol: 'ALPHAENG' });
    expect(res2.status).toBe(201);

    const listRes = await request(app).get('/watchlist');
    expect(listRes.body.data).toHaveLength(1);
  });

  it('POST /watchlist returns 404 for unknown symbol', async () => {
    const res = await request(app).post('/watchlist').send({ symbol: 'UNKNOWN' });
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toBe('Unknown stock symbol');
  });

  it('DELETE /watchlist/:symbol removes stock and returns 404 if not in watchlist', async () => {
    await request(app).post('/watchlist').send({ symbol: 'ALPHAENG' });

    const delRes = await request(app).delete('/watchlist/ALPHAENG');
    expect(delRes.status).toBe(200);

    const delAgain = await request(app).delete('/watchlist/ALPHAENG');
    expect(delAgain.status).toBe(404);
  });

  it('GET /brief returns calculated brief and validates date format', async () => {
    await request(app).post('/watchlist').send({ symbol: 'ALPHAENG' });

    const res = await request(app).get('/brief?date=2026-11-21');
    expect(res.status).toBe(200);
    expect(res.body.date).toBe('2026-11-21');
    expect(res.body.stocks).toHaveLength(1);
    expect(res.body.stocks[0].dayChangePct).toBe(6);

    const badDate = await request(app).get('/brief?date=21-11-2026');
    expect(badDate.status).toBe(400);

    const missingDate = await request(app).get('/brief?date=2026-01-01');
    expect(missingDate.status).toBe(404);
  });
});
