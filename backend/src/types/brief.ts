export type FlagLevel = 'Critical' | 'Caution' | 'Info';

export interface Flag {
  name:
    | 'Large move'
    | 'Notable move'
    | 'Volume spike'
    | 'New 20-day high'
    | 'New 20-day low';
  level: FlagLevel;
}

export interface TradingRecord {
  tradingDate: string; // YYYY-MM-DD
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface BriefStockInput {
  symbol: string;
  name: string;
  sector: string;
  records: TradingRecord[];
}

export interface BriefStockItem {
  symbol: string;
  name: string;
  sector: string;
  hasEnoughHistory: boolean;
  statusMessage?: string;
  close: number | null;
  dayChangePct: number | null;
  volumeRatio: number | null;
  twentyDayHigh: number | null;
  twentyDayLow: number | null;
  flags: Flag[];
  sentence: string;
}

export interface DailyBriefResponse {
  date: string;
  stocks: BriefStockItem[];
}
