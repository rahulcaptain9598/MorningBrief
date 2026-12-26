import { describe, it, expect } from 'vitest';
import {
  parseAndValidateCsvContent,
  validateCsvRow,
  validateHeaders,
} from '../src/importer/csv-importer';

describe('CSV Importer (Node.js + TypeScript)', () => {
  it('validates required CSV headers', () => {
    expect(
      validateHeaders(['date', 'symbol', 'name', 'sector', 'open', 'high', 'low', 'close', 'volume'])
    ).toEqual({ ok: true });

    const missing = validateHeaders(['date', 'symbol', 'close']);
    expect(missing.ok).toBe(false);
    expect(missing.error).toContain('Missing required CSV columns');
  });

  it('validates a correct CSV row and normalizes symbol to uppercase', () => {
    const res = validateCsvRow(
      {
        date: '2026-12-17',
        symbol: 'alphaeng',
        name: 'Alpha Engineering Ltd',
        sector: 'Capital Goods',
        open: '1400.00',
        high: '1420.50',
        low: '1395.00',
        close: '1412.71',
        volume: '466000',
      },
      2
    );
    expect(res.error).toBeUndefined();
    expect(res.data?.symbol).toBe('ALPHAENG');
    expect(res.data?.volume).toBe(466000);
  });

  it('rejects invalid date formats, non-numeric prices, negative volumes, and high < low', () => {
    const badDate = validateCsvRow(
      {
        date: '17-12-2026',
        symbol: 'ALPHAENG',
        name: 'Alpha',
        sector: 'Tech',
        open: '100',
        high: '110',
        low: '90',
        close: '105',
        volume: '1000',
      },
      2
    );
    expect(badDate.error).toContain('Invalid date format');

    const badPrice = validateCsvRow(
      {
        date: '2026-12-17',
        symbol: 'ALPHAENG',
        name: 'Alpha',
        sector: 'Tech',
        open: 'abc',
        high: '110',
        low: '90',
        close: '105',
        volume: '1000',
      },
      3
    );
    expect(badPrice.error).toContain('Non-numeric OHLC price');

    const negVol = validateCsvRow(
      {
        date: '2026-12-17',
        symbol: 'ALPHAENG',
        name: 'Alpha',
        sector: 'Tech',
        open: '100',
        high: '110',
        low: '90',
        close: '105',
        volume: '-50',
      },
      4
    );
    expect(negVol.error).toContain('Negative volume');

    const badOhlc = validateCsvRow(
      {
        date: '2026-12-17',
        symbol: 'ALPHAENG',
        name: 'Alpha',
        sector: 'Tech',
        open: '100',
        high: '80',
        low: '90',
        close: '85',
        volume: '1000',
      },
      5
    );
    expect(badOhlc.error).toContain('Invalid OHLC relationship');

    const zeroPrice = validateCsvRow(
      {
        date: '2026-12-17',
        symbol: 'ALPHAENG',
        name: 'Alpha',
        sector: 'Tech',
        open: '0',
        high: '110',
        low: '90',
        close: '100',
        volume: '1000',
      },
      6
    );
    expect(zeroPrice.error).toContain('greater than zero');

    const outsideHL = validateCsvRow(
      {
        date: '2026-12-17',
        symbol: 'ALPHAENG',
        name: 'Alpha',
        sector: 'Tech',
        open: '120',
        high: '110',
        low: '90',
        close: '100',
        volume: '1000',
      },
      7
    );
    expect(outsideHL.error).toContain('within [low, high]');
  });

  it('handles partial failures without stopping valid rows', () => {
    const csv = [
      'date,symbol,name,sector,open,high,low,close,volume',
      '2026-12-17,ALPHAENG,Alpha Engineering Ltd,Capital Goods,1400,1420,1395,1412.71,466000',
      '17-12-2026,BETATECH,Beta Tech,IT,2400,2420,2390,2410,100000',
      '2026-12-17,GAMMAFIN,Gamma Fin,Financials,890,900,880,895,-10',
    ].join('\n');

    const { validRows, summary } = parseAndValidateCsvContent(csv, 'test.csv');
    expect(summary.totalRows).toBe(3);
    expect(validRows).toHaveLength(1);
    expect(summary.failedRows).toBe(2);
    expect(summary.errors).toHaveLength(2);
  });
});
