import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import { campusConfig } from './config.js';
import { authRouter } from './routes/auth.js';
import { outletsRouter } from './routes/outlets.js';
import { ordersRouter } from './routes/orders.js';
import { aiRouter } from './routes/ai.js';
import { adminRouter } from './routes/admin.js';

export function createApp() {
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

  app.use((err: any, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) return next(err);
    const status = err?.status >= 400 && err.status < 500 ? err.status : 500;
    if (status === 500) console.error('[backend]', err);
    res.status(status).json({ error: status === 500 ? 'Something went wrong. Try again.' : 'Invalid request' });
  });

  return app;
}
