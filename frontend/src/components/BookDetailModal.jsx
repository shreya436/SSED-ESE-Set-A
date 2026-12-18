import React from 'react';

export function BookDetailModal({ book, onClose, onAddToCart, onQuickOrder, onEdit, onDelete, orderingId }) {
  if (!book) return null;
  const outOfStock = Number(book.stock) <= 0;

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <span className="badge badge-category">{book.category || 'General'}</span>
            <h2>{book.title}</h2>
            <p className="muted">by {book.author}</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <div className="modal-body">
          <p className="detail-description">
            {book.description || 'No additional synopsis provided for this title.'}
          </p>

          <dl className="detail-specs">
            <div>
              <dt>Price</dt>
              <dd className="price-highlight">${Number(book.price).toFixed(2)}</dd>
            </div>
            <div>
              <dt>Availability</dt>
              <dd>{outOfStock ? 'Out of Stock' : `${book.stock} copies available`}</dd>
            </div>
            <div>
              <dt>ISBN</dt>
              <dd>{book.isbn || 'N/A'}</dd>
            </div>
            <div>
              <dt>Published</dt>
              <dd>{book.published_year || 'N/A'}</dd>
            </div>
          </dl>
        </div>

        <div className="modal-footer space-between">
          <div className="row-gap">
            <button type="button" className="btn btn-ghost" onClick={() => onEdit(book)}>
              Edit Book
            </button>
            <button type="button" className="btn btn-danger-outline" onClick={() => onDelete(book)}>
              Delete
            </button>
          </div>
          <div className="row-gap">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={outOfStock}
              onClick={() => {
                onAddToCart(book);
                onClose();
              }}
            >
              Add to Cart
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={outOfStock || orderingId === book.id}
              onClick={() => onQuickOrder(book)}
            >
              {orderingId === book.id ? 'Placing Order...' : 'Place Demo Order'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
