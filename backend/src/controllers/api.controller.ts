import { NextFunction, Request, Response } from 'express';
import { BriefService } from '../services/brief.service';
import { addWatchlistSchema, briefDateQuerySchema } from '../validators/api.validators';

export function createApiController(service: BriefService) {
  return {
    getInstruments: async (_req: Request, res: Response, next: NextFunction) => {
      try {
        const instruments = await service.getInstruments();
        res.json({ success: true, data: instruments });
      } catch (err) {
        next(err);
      }
    },

    getWatchlist: async (_req: Request, res: Response, next: NextFunction) => {
      try {
        const watchlist = await service.getWatchlist();
        res.json({ success: true, data: watchlist });
      } catch (err) {
        next(err);
      }
    },

    addToWatchlist: async (req: Request, res: Response, next: NextFunction) => {
      try {
        const { symbol } = addWatchlistSchema.parse(req.body);
        const entry = await service.addToWatchlist(symbol);
        res.status(201).json({ success: true, data: entry });
      } catch (err) {
        next(err);
      }
    },

    removeFromWatchlist: async (req: Request, res: Response, next: NextFunction) => {
      try {
        const symbol = String(req.params.symbol || '');
        await service.removeFromWatchlist(symbol);
        res.json({ success: true, message: `Removed ${symbol.toUpperCase()} from watchlist` });
      } catch (err) {
        next(err);
      }
    },

    getBrief: async (req: Request, res: Response, next: NextFunction) => {
      try {
        const { date } = briefDateQuerySchema.parse(req.query);
        const brief = await service.getDailyBrief(date);
        res.json({ success: true, ...brief });
      } catch (err) {
        next(err);
      }
    },
  };
}
