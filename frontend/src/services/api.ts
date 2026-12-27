import axios from 'axios';
import { DailyBriefResponse, Instrument, WatchlistItem } from '../types/api';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

export async function fetchInstruments(): Promise<Instrument[]> {
  const { data } = await apiClient.get<{ success: boolean; data: Instrument[] }>('/instruments');
  return data.data;
}

export async function fetchWatchlist(): Promise<WatchlistItem[]> {
  const { data } = await apiClient.get<{ success: boolean; data: WatchlistItem[] }>('/watchlist');
  return data.data;
}

export async function addToWatchlist(symbol: string): Promise<WatchlistItem> {
  const { data } = await apiClient.post<{ success: boolean; data: WatchlistItem }>('/watchlist', {
    symbol,
  });
  return data.data;
}

export async function removeFromWatchlist(symbol: string): Promise<void> {
  await apiClient.delete(`/watchlist/${encodeURIComponent(symbol)}`);
}

export async function fetchDailyBrief(date?: string): Promise<DailyBriefResponse> {
  const params = date ? { date } : undefined;
  const { data } = await apiClient.get<DailyBriefResponse>('/brief', { params });
  return data;
}

export interface CsvImportSummary {
  fileName: string;
  totalRows: number;
  insertedRows: number;
  skippedRows: number;
  failedRows: number;
}

export async function uploadCsvContent(
  fileName: string,
  content: string
): Promise<CsvImportSummary> {
  const { data } = await apiClient.post<{ success: boolean; data: CsvImportSummary }>('/import', {
    fileName,
    content,
  });
  return data.data;
}
