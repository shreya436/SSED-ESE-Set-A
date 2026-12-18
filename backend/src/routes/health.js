import { Router } from 'express';
import { register } from '../metrics/prometheus.js';

export function createHealthRouter(pool) {
  const router = Router();

  // Readiness / Health probe - verifies PostgreSQL connectivity
  router.get('/health', async (_req, res) => {
    try {
      await pool.query('SELECT 1');
      return res.json({
        status: 'ok',
        database: 'connected',
        uptimeSeconds: Math.round(process.uptime()),
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      return res.status(503).json({
        status: 'error',
        database: 'disconnected',
        error: err.message,
        timestamp: new Date().toISOString(),
      });
    }
  });

  // Liveness probe - lightweight process responsiveness check
  router.get('/health/live', (_req, res) => {
    res.json({ status: 'alive', uptimeSeconds: Math.round(process.uptime()) });
  });

  // Prometheus scrape endpoint
  router.get('/metrics', async (_req, res, next) => {
    try {
      res.set('Content-Type', register.contentType);
      res.end(await register.metrics());
    } catch (err) {
      next(err);
    }
  });

  // Controlled 5xx error simulation endpoint for Q2 Part C Grafana Alert verification
  router.post('/api/simulate-error', (_req, res) => {
    res.status(500).json({
      error: 'Simulated HTTP 500 error for Prometheus & Grafana alert rule verification',
      timestamp: new Date().toISOString(),
    });
  });

  return router;
}
