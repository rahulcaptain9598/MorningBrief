import cors from 'cors';
import express from 'express';
import { env } from './config/env';
import { errorHandler } from './middleware/error-handler';
import { pgStockRepository, StockRepository } from './repositories/stock.repository';
import { createApiRouter } from './routes/api.routes';
import { BriefService } from './services/brief.service';

export function createApp(repo: StockRepository = pgStockRepository) {
  const app = express();

  app.use(
    cors({
      origin: env.corsOrigin,
      methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
    })
  );
  app.use(express.json());

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'mini-morning-brief-api' });
  });

  const briefService = new BriefService(repo);
  app.use('/', createApiRouter(briefService));

  app.use(errorHandler);

  return app;
}
