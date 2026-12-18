import React, { useState } from 'react';

export function CartDrawer({
  isOpen,
  onClose,
  cart,
  onUpdateQty,
  onRemoveItem,
  onSubmitOrder,
  submitting,
}) {
  const [customerName, setCustomerName] = useState('Campus Student');
  const [customerEmail, setCustomerEmail] = useState('student@university.edu');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');

  if (!isOpen) return null;

  const total = cart.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0);

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError('');

    if (cart.length === 0) {
      setFormError('Your cart is empty.');
      return;
    }
    if (customerName.trim().length < 2) {
      setFormError('Please enter your name (at least 2 characters).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail.trim())) {
      setFormError('Please enter a valid university email address.');
      return;
    }

    const ok = await onSubmitOrder({
      customerName: customerName.trim(),
      customerEmail: customerEmail.trim(),
      notes: notes.trim(),
      items: cart.map((item) => ({ bookId: item.id, quantity: item.quantity })),
    });
    if (ok) {
      setNotes('');
    }
  }

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="drawer" onClick={(e) => e.stopPropagation()} aria-label="Shopping cart">
        <div className="drawer-header">
          <h2>Demo Order Cart ({cart.reduce((s, i) => s + i.quantity, 0)})</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close cart">
            ✕
          </button>
        </div>

        <div className="drawer-body">
          {cart.length === 0 ? (
            <div className="empty-state">
              <p>Your cart is empty.</p>
              <p className="muted">Add books from the catalogue to place a multi-book demo order.</p>
            </div>
          ) : (
            <ul className="cart-list">
              {cart.map((item) => (
                <li key={item.id} className="cart-item">
                  <div className="cart-item-info">
                    <strong>{item.title}</strong>
                    <span className="muted">${Number(item.price).toFixed(2)} each</span>
                  </div>
                  <div className="cart-qty-controls">
                    <button
                      type="button"
                      className="qty-btn"
                      onClick={() => onUpdateQty(item.id, item.quantity - 1)}
                    >
                      −
                    </button>
                    <span>{item.quantity}</span>
                    <button
                      type="button"
                      className="qty-btn"
                      disabled={item.quantity >= item.stock}
                      onClick={() => onUpdateQty(item.id, item.quantity + 1)}
                    >
                      +
                    </button>
                    <button
                      type="button"
                      className="icon-btn danger-text"
                      onClick={() => onRemoveItem(item.id)}
                      title="Remove item"
                    >
                      🗑
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {cart.length > 0 && (
            <form className="checkout-form" onSubmit={handleSubmit}>
              <div className="cart-total-row">
                <span>Order Total</span>
                <strong>${total.toFixed(2)}</strong>
              </div>

              <label>
                Student / Customer Name
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  required
                />
              </label>

              <label>
                Email Address
                <input
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  required
                />
              </label>

              <label>
                Order Notes (optional)
                <input
                  type="text"
                  placeholder="e.g. Lab pickup, semester course"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </label>

              {formError && <p className="alert alert-error">{formError}</p>}

              <button type="submit" className="btn btn-primary btn-full" disabled={submitting}>
                {submitting ? 'Submitting Demo Order...' : 'Place Demo Order'}
              </button>
            </form>
          )}
        </div>
      </aside>
    </div>
  );
}
