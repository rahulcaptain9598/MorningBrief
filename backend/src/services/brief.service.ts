import { AppError } from '../middleware/error-handler';
import { StockRepository } from '../repositories/stock.repository';
import { DailyBriefResponse } from '../types/brief';
import { generateDailyBrief } from './brief-engine';

export class BriefService {
  constructor(private readonly repo: StockRepository) {}

  async getInstruments() {
    return this.repo.getAllInstruments();
  }

  async getWatchlist() {
    return this.repo.getWatchlist();
  }

  async addToWatchlist(symbol: string) {
    const normalized = symbol.trim().toUpperCase();
    const instrument = await this.repo.getInstrumentBySymbol(normalized);
    if (!instrument) {
      throw new AppError(404, 'Unknown stock symbol');
    }
    return this.repo.addToWatchlist(instrument.id, instrument.symbol);
  }

  async removeFromWatchlist(symbol: string) {
    const normalized = symbol.trim().toUpperCase();
    const removed = await this.repo.removeFromWatchlist(normalized);
    if (!removed) {
      throw new AppError(404, 'Stock symbol not found in watchlist');
    }
  }

  async getDailyBrief(requestedDate?: string): Promise<DailyBriefResponse> {
    let targetDate = requestedDate;
    if (!targetDate) {
      const latest = await this.repo.getLatestTradingDate();
      if (!latest) {
        throw new AppError(404, 'No trading data available in database');
      }
      targetDate = latest;
    } else {
      const exists = await this.repo.hasDataForDate(targetDate);
      if (!exists) {
        throw new AppError(404, `No trading data available for date ${targetDate}`);
      }
    }

    const watchlist = await this.repo.getWatchlist();
    if (watchlist.length === 0) {
      return { date: targetDate, stocks: [] };
    }

    const inputs = await Promise.all(
      watchlist.map(async (item) => {
        const records = await this.repo.getTradingRecordsUpToDate(
          item.symbol,
          targetDate!,
          30
        );
        return {
          symbol: item.symbol,
          name: item.name,
          sector: item.sector,
          records,
        };
      })
    );

    const stocks = generateDailyBrief(inputs, targetDate);
    return { date: targetDate, stocks };
  }
}
