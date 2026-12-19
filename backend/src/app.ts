import express from 'express';
import cors from 'cors';
import { campusConfig } from './config.js';
import { runSeed } from './db/seed.js';
import { authRouter } from './routes/auth.js';
import { outletsRouter } from './routes/outlets.js';
import { ordersRouter } from './routes/orders.js';
import { aiRouter } from './routes/ai.js';
import { adminRouter } from './routes/admin.js';
import { addSseClient } from './services/sse.js';
import { optionalAuth, AuthedRequest } from './middleware/auth.js';

export function createApp() {
  runSeed(false);

  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'smartbite-backend', campus: campusConfig.campusName });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/outlets', outletsRouter);
  app.use('/api/orders', ordersRouter);
  app.use('/api/ai', aiRouter);
  app.use('/api/admin', adminRouter);

  app.get('/api/orders/stream', optionalAuth, (req: AuthedRequest, res) => {
    addSseClient(res, {
      userId: req.user?.userId,
      outletId: req.user?.outletId,
      role: req.user?.role,
    });
  });

  return app;
}
