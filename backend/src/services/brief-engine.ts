import {
  BriefStockInput,
  BriefStockItem,
  Flag,
  FlagLevel,
  TradingRecord,
} from '../types/brief';

const REQUIRED_HISTORY_DAYS = 21; // Selected brief date + 20 prior trading days

const LEVEL_PRIORITY: Record<FlagLevel, number> = {
  Critical: 0,
  Caution: 1,
  Info: 2,
};

function roundTo(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function getHighestPriority(flags: Flag[]): number {
  if (flags.length === 0) return 3;
  return Math.min(...flags.map((f) => LEVEL_PRIORITY[f.level]));
}

function formatInr(value: number): string {
  return `₹${value.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function generateFactualSentence(
  symbol: string,
  close: number | null,
  dayChangePct: number | null,
  volumeRatio: number | null,
  flags: Flag[],
  hasEnoughHistory: boolean
): string {
  if (!hasEnoughHistory || close === null) {
    return 'Not enough history to calculate the required indicators.';
  }

  const parts: string[] = [];

  if (dayChangePct !== null) {
    const direction = dayChangePct >= 0 ? 'up' : 'down';
    const absPct = Math.abs(dayChangePct).toFixed(2);
    parts.push(`${symbol} closed at ${formatInr(close)}, ${direction} ${absPct}% from its previous trading day`);
  } else {
    parts.push(`${symbol} closed at ${formatInr(close)}`);
  }

  if (volumeRatio !== null) {
    parts.push(`on ${volumeRatio.toFixed(2)}x its 20-day average volume`);
  }

  let sentence = `${parts.join(', ')}.`;

  const hasNewHigh = flags.some((f) => f.name === 'New 20-day high');
  const hasNewLow = flags.some((f) => f.name === 'New 20-day low');

  if (hasNewHigh) {
    sentence += ` ${symbol} closed above its previous 20-trading-day closing high.`;
  } else if (hasNewLow) {
    sentence += ` ${symbol} closed below its previous 20-trading-day closing low.`;
  }

  return sentence;
}

export function calculateStockBrief(
  input: BriefStockInput,
  briefDate: string
): BriefStockItem {
  // Sort records chronologically ascending by tradingDate
  const sorted = [...input.records].sort((a, b) =>
    a.tradingDate.localeCompare(b.tradingDate)
  );

  // Find the record for the selected briefDate
  const targetIndex = sorted.findIndex((r) => r.tradingDate === briefDate);

  if (targetIndex === -1) {
    return {
      symbol: input.symbol,
      name: input.name,
      sector: input.sector,
      hasEnoughHistory: false,
      statusMessage: 'Not enough history',
      close: null,
      dayChangePct: null,
      volumeRatio: null,
      twentyDayHigh: null,
      twentyDayLow: null,
      flags: [],
      sentence: 'Not enough history to calculate the required indicators.',
    };
  }

  const currentRecord: TradingRecord = sorted[targetIndex];
  const priorRecords = sorted.slice(0, targetIndex);

  // Need at least 20 prior trading days (total 21 including briefDate)
  if (priorRecords.length < REQUIRED_HISTORY_DAYS - 1) {
    return {
      symbol: input.symbol,
      name: input.name,
      sector: input.sector,
      hasEnoughHistory: false,
      statusMessage: 'Not enough history',
      close: roundTo(currentRecord.close, 2),
      dayChangePct: null,
      volumeRatio: null,
      twentyDayHigh: null,
      twentyDayLow: null,
      flags: [],
      sentence: 'Not enough history to calculate the required indicators.',
    };
  }

  const prev20 = priorRecords.slice(-20);
  const previousDay = prev20[prev20.length - 1];

  // Day Change %
  let dayChangePct: number | null = null;
  if (previousDay.close > 0) {
    dayChangePct = roundTo(
      ((currentRecord.close - previousDay.close) / previousDay.close) * 100,
      2
    );
  }

  // Volume Ratio
  const totalVol20 = prev20.reduce((sum, r) => sum + r.volume, 0);
  const avgVol20 = totalVol20 / 20;
  let volumeRatio: number | null = null;
  if (avgVol20 > 0) {
    volumeRatio = roundTo(currentRecord.volume / avgVol20, 2);
  }

  // Previous 20 Trading Day High & Low (closing prices)
  const prev20Closes = prev20.map((r) => r.close);
  const twentyDayHigh = roundTo(Math.max(...prev20Closes), 2);
  const twentyDayLow = roundTo(Math.min(...prev20Closes), 2);

  // Flag Generation
  const flags: Flag[] = [];

  if (dayChangePct !== null) {
    const absChange = Math.abs(dayChangePct);
    if (absChange >= 5) {
      flags.push({ name: 'Large move', level: 'Critical' });
    } else if (absChange >= 2 && absChange < 5) {
      flags.push({ name: 'Notable move', level: 'Caution' });
    }
  }

  if (volumeRatio !== null && volumeRatio >= 2.0) {
    flags.push({ name: 'Volume spike', level: 'Caution' });
  }

  if (currentRecord.close > twentyDayHigh) {
    flags.push({ name: 'New 20-day high', level: 'Info' });
  }

  if (currentRecord.close < twentyDayLow) {
    flags.push({ name: 'New 20-day low', level: 'Info' });
  }

  const closeRounded = roundTo(currentRecord.close, 2);
  const sentence = generateFactualSentence(
    input.symbol,
    closeRounded,
    dayChangePct,
    volumeRatio,
    flags,
    true
  );

  return {
    symbol: input.symbol,
    name: input.name,
    sector: input.sector,
    hasEnoughHistory: true,
    close: closeRounded,
    dayChangePct,
    volumeRatio,
    twentyDayHigh,
    twentyDayLow,
    flags,
    sentence,
  };
}

export function generateDailyBrief(
  stocks: BriefStockInput[],
  briefDate: string
): BriefStockItem[] {
  const items = stocks.map((stock) => calculateStockBrief(stock, briefDate));

  return items.sort((a, b) => {
    const prioA = getHighestPriority(a.flags);
    const prioB = getHighestPriority(b.flags);
    if (prioA !== prioB) {
      return prioA - prioB;
    }

    const absA = a.dayChangePct !== null ? Math.abs(a.dayChangePct) : -1;
    const absB = b.dayChangePct !== null ? Math.abs(b.dayChangePct) : -1;
    if (absA !== absB) {
      return absB - absA;
    }

    return a.symbol.localeCompare(b.symbol);
  });
}
