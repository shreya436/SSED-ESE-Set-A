import React from 'react';

export function OrdersView({ orders, loading, onRefresh }) {
  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h2>Demo Orders History</h2>
          <p className="muted">Persisted in PostgreSQL via POST /api/orders and GET /api/orders</p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={onRefresh} disabled={loading}>
          {loading ? 'Refreshing...' : 'Refresh Orders'}
        </button>
      </div>

      {loading && orders.length === 0 ? (
        <p className="muted">Loading orders...</p>
      ) : orders.length === 0 ? (
        <div className="empty-state">
          <p>No demo orders placed yet.</p>
          <p className="muted">Browse the catalogue and click Quick Order or checkout via Cart.</p>
        </div>
      ) : (
        <div className="orders-list">
          {orders.map((order) => (
            <article key={order.orderId} className="order-card">
              <div className="order-card-top">
                <div>
                  <span className="order-code">{order.orderId}</span>
                  <span className="badge badge-stock">{order.status}</span>
                </div>
                <strong>${Number(order.totalAmount).toFixed(2)}</strong>
              </div>
              <p className="muted">
                {order.customerName} ({order.customerEmail}) ·{' '}
                {new Date(order.createdAt).toLocaleString()}
              </p>
              {order.notes && <p className="order-notes">Note: {order.notes}</p>}
              <ul className="order-items-list">
                {order.items.map((item, idx) => (
                  <li key={`${order.orderId}-${idx}`}>
                    <span>
                      {item.quantity} × {item.title}
                    </span>
                    <span>${(Number(item.unitPrice) * item.quantity).toFixed(2)}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
