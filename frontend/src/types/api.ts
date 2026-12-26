export type FlagLevel = 'Critical' | 'Caution' | 'Info';

export interface Flag {
  name: string;
  level: FlagLevel;
}

export interface Instrument {
  id: number;
  symbol: string;
  name: string;
  sector: string;
}

export interface WatchlistItem {
  id: number;
  symbol: string;
  name: string;
  sector: string;
  createdAt: string;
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
  success: boolean;
  date: string;
  stocks: BriefStockItem[];
}
