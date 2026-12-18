import React from 'react';

const CATEGORY_COLORS = {
  'Cloud & Kubernetes': '#1d4ed8',
  'Distributed Systems': '#7c3aed',
  'Observability & SRE': '#0f766e',
  Databases: '#b45309',
  'Software Engineering': '#be123c',
};

export function BookCard({ book, onViewDetails, onAddToCart, onQuickOrder, orderingId }) {
  const accent = CATEGORY_COLORS[book.category] || '#2563eb';
  const outOfStock = Number(book.stock) <= 0;

  return (
    <article className="book-card">
      <div className="book-accent" style={{ backgroundColor: accent }} />
      <div className="book-card-body">
        <div className="book-meta-row">
          <span className="badge badge-category">{book.category || 'General'}</span>
          <span className={`badge ${outOfStock ? 'badge-danger' : 'badge-stock'}`}>
            {outOfStock ? 'Out of stock' : `${book.stock} in stock`}
          </span>
        </div>

        <h3 className="book-title" onClick={() => onViewDetails(book)}>
          {book.title}
        </h3>
        <p className="book-author">by {book.author}</p>
        <p className="book-desc">
          {book.description
            ? book.description.slice(0, 105) + (book.description.length > 105 ? '...' : '')
            : 'Recommended university engineering text.'}
        </p>

        <div className="book-footer">
          <div>
            <span className="book-price">${Number(book.price).toFixed(2)}</span>
            {book.published_year ? (
              <span className="book-year"> · {book.published_year}</span>
            ) : null}
          </div>
          <div className="book-actions">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => onViewDetails(book)}
            >
              Details
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={outOfStock}
              onClick={() => onAddToCart(book)}
            >
              + Cart
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={outOfStock || orderingId === book.id}
              onClick={() => onQuickOrder(book)}
            >
              {orderingId === book.id ? 'Ordering...' : 'Quick Order'}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
