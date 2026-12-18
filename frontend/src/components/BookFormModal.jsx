import React, { useEffect, useState } from 'react';

const CATEGORIES = [
  'Cloud & Kubernetes',
  'Distributed Systems',
  'Observability & SRE',
  'Databases',
  'Software Engineering',
  'General',
];

export function BookFormModal({ isOpen, initialBook, onClose, onSave, saving }) {
  const [form, setForm] = useState({
    title: '',
    author: '',
    price: '29.99',
    category: 'Cloud & Kubernetes',
    isbn: '',
    published_year: String(new Date().getFullYear()),
    stock: '15',
    description: '',
  });
  const [error, setError] = useState('');

  useEffect(() => {
    if (initialBook) {
      setForm({
        title: initialBook.title || '',
        author: initialBook.author || '',
        price: String(initialBook.price ?? '0'),
        category: initialBook.category || 'General',
        isbn: initialBook.isbn || '',
        published_year: String(initialBook.published_year ?? new Date().getFullYear()),
        stock: String(initialBook.stock ?? 10),
        description: initialBook.description || '',
      });
    } else {
      setForm({
        title: '',
        author: '',
        price: '29.99',
        category: 'Cloud & Kubernetes',
        isbn: '',
        published_year: String(new Date().getFullYear()),
        stock: '15',
        description: '',
      });
    }
    setError('');
  }, [initialBook, isOpen]);

  if (!isOpen) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (form.title.trim().length < 2 || form.author.trim().length < 2) {
      setError('Title and Author must each be at least 2 characters.');
      return;
    }
    const price = Number(form.price);
    const stock = Number(form.stock);
    const year = Number(form.published_year);
    if (!Number.isFinite(price) || price < 0) {
      setError('Price must be a valid non-negative number.');
      return;
    }
    if (!Number.isInteger(stock) || stock < 0) {
      setError('Stock must be a non-negative integer.');
      return;
    }
    if (form.published_year && (!Number.isInteger(year) || year < 1900 || year > 2100)) {
      setError('Published year must be between 1900 and 2100.');
      return;
    }

    try {
      await onSave({
        title: form.title.trim(),
        author: form.author.trim(),
        price,
        category: form.category,
        isbn: form.isbn.trim(),
        published_year: form.published_year ? year : undefined,
        stock,
        description: form.description.trim(),
      });
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{initialBook ? 'Edit Book' : 'Add New Book to Catalogue'}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <form className="modal-body form-grid" onSubmit={handleSubmit}>
          <label className="full-span">
            Book Title *
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Kubernetes in Action"
            />
          </label>

          <label>
            Author *
            <input
              type="text"
              required
              value={form.author}
              onChange={(e) => setForm({ ...form, author: e.target.value })}
              placeholder="e.g. Marko Luksa"
            />
          </label>

          <label>
            Category
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>

          <label>
            Price (USD) *
            <input
              type="number"
              step="0.01"
              min="0"
              required
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
            />
          </label>

          <label>
            Stock *
            <input
              type="number"
              min="0"
              step="1"
              required
              value={form.stock}
              onChange={(e) => setForm({ ...form, stock: e.target.value })}
            />
          </label>

          <label>
            ISBN
            <input
              type="text"
              value={form.isbn}
              onChange={(e) => setForm({ ...form, isbn: e.target.value })}
              placeholder="978-..."
            />
          </label>

          <label>
            Published Year
            <input
              type="number"
              min="1900"
              max="2100"
              value={form.published_year}
              onChange={(e) => setForm({ ...form, published_year: e.target.value })}
            />
          </label>

          <label className="full-span">
            Description
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Short summary of topics covered..."
            />
          </label>

          {error && <p className="alert alert-error full-span">{error}</p>}

          <div className="modal-footer full-span">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : initialBook ? 'Save Changes' : 'Add Book'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
