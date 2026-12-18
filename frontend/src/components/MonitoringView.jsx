import React, { useEffect, useState } from 'react';
import { bookstoreApi } from '../api/bookstore.js';

function parseMetricCounts(metricsText) {
  const lines = metricsText.split('\n');
  let totalRequests = 0;
  let error5xx = 0;
  let ordersConfirmed = 0;

  for (const line of lines) {
    if (line.startsWith('#') || !line.trim()) continue;
    if (line.startsWith('http_requests_total{')) {
      const val = Number(line.split(/\s+/).pop());
      if (Number.isFinite(val)) {
        totalRequests += val;
        if (line.includes('status_code="5')) error5xx += val;
      }
    }
    if (line.startsWith('bookstore_orders_total{') && line.includes('status="confirmed"')) {
      const val = Number(line.split(/\s+/).pop());
      if (Number.isFinite(val)) ordersConfirmed += val;
    }
  }
  return { totalRequests, error5xx, ordersConfirmed };
}

export function MonitoringView() {
  const [health, setHealth] = useState(null);
  const [metricsRaw, setMetricsRaw] = useState('');
  const [summary, setSummary] = useState({ totalRequests: 0, error5xx: 0, ordersConfirmed: 0 });
  const [statusMsg, setStatusMsg] = useState('');
  const [loading, setLoading] = useState(false);

  async function refresh() {
    setLoading(true);
    try {
      const [h, m] = await Promise.all([
        bookstoreApi.getHealth(),
        bookstoreApi.getMetricsText(),
      ]);
      setHealth(h);
      setMetricsRaw(m);
      setSummary(parseMetricCounts(m));
    } catch (err) {
      setStatusMsg(`Observability check error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  async function handleSimulate5xx() {
    setStatusMsg('');
    try {
      await bookstoreApi.simulateError();
    } catch (err) {
      setStatusMsg(`Triggered controlled HTTP 500 (${err.message}). Refreshing metrics...`);
      await refresh();
    }
  }

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h2>Observability, Prometheus & Alerting</h2>
          <p className="muted">Live telemetry from /health and /metrics endpoints</p>
        </div>
        <div className="row-gap">
          <button type="button" className="btn btn-danger-outline" onClick={handleSimulate5xx}>
            Simulate 5xx Alert Test
          </button>
          <button type="button" className="btn btn-secondary" onClick={refresh} disabled={loading}>
            {loading ? 'Refreshing...' : 'Refresh Telemetry'}
          </button>
        </div>
      </div>

      {statusMsg && <div className="alert alert-info">{statusMsg}</div>}

      <div className="stats-grid">
        <div className="stat-card">
          <span className="stat-label">Backend Health</span>
          <strong className={health?.status === 'ok' ? 'ok-text' : 'danger-text'}>
            {health ? `${health.status.toUpperCase()} (${health.database})` : 'Checking...'}
          </strong>
        </div>
        <div className="stat-card">
          <span className="stat-label">HTTP Requests (http_requests_total)</span>
          <strong>{summary.totalRequests}</strong>
        </div>
        <div className="stat-card">
          <span className="stat-label">Confirmed Orders</span>
          <strong>{summary.ordersConfirmed}</strong>
        </div>
        <div className="stat-card">
          <span className="stat-label">HTTP 5xx Responses</span>
          <strong className={summary.error5xx > 0 ? 'danger-text' : ''}>{summary.error5xx}</strong>
        </div>
      </div>

      <div className="promql-box">
        <h3>Configured PromQL Queries & Alert Rule</h3>
        <ul>
          <li>
            <strong>HTTP Request Rate:</strong> <code>sum(rate(http_requests_total[5m]))</code>
          </li>
          <li>
            <strong>Requests by Status Code:</strong>{' '}
            <code>sum by (status_code) (http_requests_total)</code>
          </li>
          <li>
            <strong>Namespace CPU Usage:</strong>{' '}
            <code>
              sum(rate(container_cpu_usage_seconds_total{'{'}namespace="bookstore", container!="",
              container!="POD"{'}'}[5m]))
            </code>
          </li>
          <li>
            <strong>5xx Alert (&gt;5% for 2m):</strong>{' '}
            <code>
              (sum(rate(http_requests_total{'{'}status_code=~"5.."{'}'}[5m])) /
              clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100
            </code>
          </li>
        </ul>
      </div>

      <details className="metrics-raw-details">
        <summary>Inspect raw /metrics Prometheus exposition output</summary>
        <pre className="metrics-pre">{metricsRaw.slice(0, 4500)}</pre>
      </details>
    </section>
  );
}
