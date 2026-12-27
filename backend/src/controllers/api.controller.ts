import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { env } from '../config/env';
import { importCsvContent } from '../importer/csv-importer';
import { BriefService } from '../services/brief.service';
import { addWatchlistSchema, briefDateQuerySchema } from '../validators/api.validators';

const importCsvBodySchema = z.object({
  fileName: z.string().trim().min(1).default('upload.csv'),
  content: z.string().min(1, 'CSV content cannot be empty'),
});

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

    importCsv: async (req: Request, res: Response, next: NextFunction) => {
      try {
        const { fileName, content } = importCsvBodySchema.parse(req.body);
        const summary = await importCsvContent(content, fileName, env.databaseUrl);
        res.json({ success: true, data: summary });
      } catch (err) {
        next(err);
      }
    },
  };
}
