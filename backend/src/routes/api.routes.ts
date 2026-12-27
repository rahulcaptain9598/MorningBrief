import { Router } from 'express';
import { createApiController } from '../controllers/api.controller';
import { BriefService } from '../services/brief.service';

export function createApiRouter(service: BriefService): Router {
  const router = Router();
  const controller = createApiController(service);

  router.get('/instruments', controller.getInstruments);
  router.get('/watchlist', controller.getWatchlist);
  router.post('/watchlist', controller.addToWatchlist);
  router.delete('/watchlist/:symbol', controller.removeFromWatchlist);
  router.get('/brief', controller.getBrief);
  router.post('/import', controller.importCsv);

  return router;
}
