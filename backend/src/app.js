import express from 'express';
import cors from 'cors';
import { config } from './config/env.js';
import { metricsMiddleware } from './metrics/prometheus.js';
import { createBooksRouter } from './routes/books.js';
import { createOrdersRouter } from './routes/orders.js';
import { createHealthRouter } from './routes/health.js';

export function createApp(pool) {
  const app = express();

  app.use(
    cors({
      origin: config.corsOrigin === '*' ? true : config.corsOrigin.split(',').map((s) => s.trim()),
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(metricsMiddleware);

  app.use('/', createHealthRouter(pool));
  app.use('/api/books', createBooksRouter(pool));
  app.use('/api/orders', createOrdersRouter(pool));

  app.use((_req, res) => {
    res.status(404).json({ error: 'Endpoint not found' });
  });

  app.use((err, _req, res, _next) => {
    console.error('Unhandled API error:', err);
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}
