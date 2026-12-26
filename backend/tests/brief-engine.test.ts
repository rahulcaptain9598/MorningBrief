import { describe, it, expect } from 'vitest';
import { calculateStockBrief, generateDailyBrief } from '../src/services/brief-engine';
import { BriefStockInput, TradingRecord } from '../src/types/brief';

function makeRecords(
  count: number,
  baseClose = 1000,
  baseVolume = 100000,
  overrides: Partial<Record<number, Partial<TradingRecord>>> = {}
): TradingRecord[] {
  const records: TradingRecord[] = [];
  for (let i = 0; i < count; i++) {
    const day = String(i + 1).padStart(2, '0');
    const ov = overrides[i] || {};
    records.push({
      tradingDate: `2026-11-${day}`,
      open: ov.open ?? baseClose,
      high: ov.high ?? baseClose + 10,
      low: ov.low ?? baseClose - 10,
      close: ov.close ?? baseClose,
      volume: ov.volume ?? baseVolume,
    });
  }
  return records;
}

describe('Brief Engine', () => {
  it('calculates day change percentage, volume ratio, and 20-day high/low accurately', () => {
    const records = makeRecords(21, 1000, 100000, {
      10: { close: 1050 },
      15: { close: 950 },
      20: { close: 1030, volume: 200000 },
    });

    const result = calculateStockBrief(
      { symbol: 'ALPHAENG', name: 'Alpha', sector: 'Tech', records },
      '2026-11-21'
    );

    expect(result.hasEnoughHistory).toBe(true);
    expect(result.close).toBe(1030);
    expect(result.dayChangePct).toBe(3); // (1030 - 1000) / 1000 * 100
    expect(result.volumeRatio).toBe(2); // 200000 / 100000
    expect(result.twentyDayHigh).toBe(1050);
    expect(result.twentyDayLow).toBe(950);
  });

  it('triggers Large move (Critical) at exactly +5% and -5%', () => {
    const up5 = makeRecords(21, 1000, 100000, { 20: { close: 1050 } });
    const down5 = makeRecords(21, 1000, 100000, { 20: { close: 950 } });

    const resUp = calculateStockBrief({ symbol: 'A', name: 'A', sector: 'S', records: up5 }, '2026-11-21');
    const resDown = calculateStockBrief({ symbol: 'B', name: 'B', sector: 'S', records: down5 }, '2026-11-21');

    expect(resUp.flags).toContainEqual({ name: 'Large move', level: 'Critical' });
    expect(resDown.flags).toContainEqual({ name: 'Large move', level: 'Critical' });
  });

  it('triggers Notable move (Caution) at 2% inclusive and < 5% exclusive', () => {
    const at2 = makeRecords(21, 1000, 100000, { 20: { close: 1020 } });
    const below2 = makeRecords(21, 1000, 100000, { 20: { close: 1019 } });

    const resAt2 = calculateStockBrief({ symbol: 'A', name: 'A', sector: 'S', records: at2 }, '2026-11-21');
    const resBelow2 = calculateStockBrief({ symbol: 'B', name: 'B', sector: 'S', records: below2 }, '2026-11-21');

    expect(resAt2.flags).toContainEqual({ name: 'Notable move', level: 'Caution' });
    expect(resBelow2.flags.some((f) => f.name === 'Notable move')).toBe(false);
  });

  it('triggers Volume spike (Caution) at >= 2.0x', () => {
    const at2x = makeRecords(21, 1000, 100000, { 20: { volume: 200000 } });
    const res = calculateStockBrief({ symbol: 'A', name: 'A', sector: 'S', records: at2x }, '2026-11-21');
    expect(res.flags).toContainEqual({ name: 'Volume spike', level: 'Caution' });
  });

  it('triggers New 20-day high/low only on strict inequality', () => {
    const strictHigh = makeRecords(21, 1000, 100000, { 20: { close: 1001 } });
    const equalHigh = makeRecords(21, 1000, 100000, { 20: { close: 1000 } });
    const strictLow = makeRecords(21, 1000, 100000, { 20: { close: 999 } });

    const resStrictHigh = calculateStockBrief({ symbol: 'A', name: 'A', sector: 'S', records: strictHigh }, '2026-11-21');
    const resEqualHigh = calculateStockBrief({ symbol: 'B', name: 'B', sector: 'S', records: equalHigh }, '2026-11-21');
    const resStrictLow = calculateStockBrief({ symbol: 'C', name: 'C', sector: 'S', records: strictLow }, '2026-11-21');

    expect(resStrictHigh.flags).toContainEqual({ name: 'New 20-day high', level: 'Info' });
    expect(resEqualHigh.flags.some((f) => f.name === 'New 20-day high')).toBe(false);
    expect(resStrictLow.flags).toContainEqual({ name: 'New 20-day low', level: 'Info' });
  });

  it('returns Not enough history and no flags when < 21 records exist', () => {
    const records = makeRecords(20, 1000, 100000, { 19: { close: 1200, volume: 500000 } });
    const res = calculateStockBrief({ symbol: 'A', name: 'A', sector: 'S', records }, '2026-11-20');

    expect(res.hasEnoughHistory).toBe(false);
    expect(res.statusMessage).toBe('Not enough history');
    expect(res.flags).toEqual([]);
  });

  it('handles zero previous close and zero average volume safely without NaN/Infinity', () => {
    const records = makeRecords(21, 1000, 0, {
      19: { close: 0 },
      20: { close: 1050, volume: 100000 },
    });
    const res = calculateStockBrief({ symbol: 'A', name: 'A', sector: 'S', records }, '2026-11-21');

    expect(res.dayChangePct).toBeNull();
    expect(res.volumeRatio).toBeNull();
    expect(Number.isNaN(res.close)).toBe(false);
  });

  it('sorts Critical > Caution > Info > None, and by abs(dayChangePct) descending within same level', () => {
    const inputs: BriefStockInput[] = [
      { symbol: 'NONE', name: 'N', sector: 'S', records: makeRecords(21, 1000, 100000, { 20: { close: 1000 } }) },
      { symbol: 'CRIT_SMALL', name: 'CS', sector: 'S', records: makeRecords(21, 1000, 100000, { 20: { close: 945 } }) }, // -5.5%
      { symbol: 'CRIT_BIG', name: 'CB', sector: 'S', records: makeRecords(21, 1000, 100000, { 20: { close: 1060 } }) }, // +6.0%
      { symbol: 'CAUT', name: 'C', sector: 'S', records: makeRecords(21, 1000, 100000, { 20: { close: 1030 } }) }, // +3.0%
      { symbol: 'INFO', name: 'I', sector: 'S', records: makeRecords(21, 1000, 100000, { 20: { close: 1010 } }) }, // +1.0% + New High
    ];

    const sorted = generateDailyBrief(inputs, '2026-11-21');
    expect(sorted.map((s) => s.symbol)).toEqual([
      'CRIT_BIG',
      'CRIT_SMALL',
      'CAUT',
      'INFO',
      'NONE',
    ]);
  });
});
