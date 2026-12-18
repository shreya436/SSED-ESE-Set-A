import client from 'prom-client';

const register = new client.Registry();

client.collectDefaultMetrics({
  register,
  prefix: '',
});

/**
 * Total HTTP requests counter using labelNames expected by the Q2 PromQL queries:
 *   sum(rate(http_requests_total[5m]))
 *   sum by (status_code) (http_requests_total)
 */
export const httpRequestsTotal = new client.Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests handled by the bookstore API',
  labelNames: ['method', 'route', 'status_code'],
  registers: [register],
});

export const httpRequestDurationSeconds = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'HTTP request latency in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
  registers: [register],
});

export const bookstoreOrdersTotal = new client.Counter({
  name: 'bookstore_orders_total',
  help: 'Total number of demo orders placed in the bookstore',
  labelNames: ['status'],
  registers: [register],
});

export const bookstoreBooksCatalogGauge = new client.Gauge({
  name: 'bookstore_books_catalog_total',
  help: 'Current number of books in the bookstore catalogue',
  registers: [register],
});

/**
 * Express middleware that records request count and duration once the response finishes.
 * Excludes /metrics scrapes from distorting application traffic counts? Wait:
 * Keep all routes except optionally leaving standard tracking; actually tracking all routes
 * matches the starter repo's `res.on('finish', ...)` behavior cleanly while normalizing route paths.
 */
export function metricsMiddleware(req, res, next) {
  const startNs = process.hrtime.bigint();

  res.on('finish', () => {
    const durationSec = Number(process.hrtime.bigint() - startNs) / 1e9;
    const route = req.route?.path
      ? `${req.baseUrl || ''}${req.route.path}`
      : req.path || 'unknown';
    const labels = {
      method: req.method,
      route,
      status_code: String(res.statusCode),
    };
    httpRequestsTotal.inc(labels);
    httpRequestDurationSeconds.observe(labels, durationSec);
  });

  next();
}

export { register };
