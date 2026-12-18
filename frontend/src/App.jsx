import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { bookstoreApi } from './api/bookstore.js';
import { BookCard } from './components/BookCard.jsx';
import { BookDetailModal } from './components/BookDetailModal.jsx';
import { BookFormModal } from './components/BookFormModal.jsx';
import { CartDrawer } from './components/CartDrawer.jsx';
import { OrdersView } from './components/OrdersView.jsx';
import { MonitoringView } from './components/MonitoringView.jsx';

export function App() {
  const [activeTab, setActiveTab] = useState('catalogue');
  const [books, setBooks] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loadingBooks, setLoadingBooks] = useState(true);
  const [loadingOrders, setLoadingOrders] = useState(false);

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [sort, setSort] = useState('id');

  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [selectedBook, setSelectedBook] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingBook, setEditingBook] = useState(null);
  const [savingBook, setSavingBook] = useState(false);
  const [orderingId, setOrderingId] = useState(null);
  const [submittingCart, setSubmittingCart] = useState(false);

  const [banner, setBanner] = useState(null); // { type: 'success' | 'error', text: string }

  const showBanner = (type, text) => {
    setBanner({ type, text });
  };

  const loadBooks = useCallback(async () => {
    setLoadingBooks(true);
    try {
      const data = await bookstoreApi.getBooks({ search, category, sort });
      setBooks(data);
    } catch (err) {
      showBanner('error', `Could not load books: ${err.message}`);
    } finally {
      setLoadingBooks(false);
    }
  }, [search, category, sort]);

  const loadOrders = useCallback(async () => {
    setLoadingOrders(true);
    try {
      const data = await bookstoreApi.getOrders();
      setOrders(data);
    } catch (err) {
      showBanner('error', `Could not load orders: ${err.message}`);
    } finally {
      setLoadingOrders(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadBooks();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadBooks]);

  useEffect(() => {
    if (activeTab === 'orders') {
      loadOrders();
    }
  }, [activeTab, loadOrders]);

  const categories = useMemo(() => {
    const set = new Set(['All', 'Cloud & Kubernetes', 'Distributed Systems', 'Observability & SRE', 'Databases', 'Software Engineering']);
    for (const b of books) {
      if (b.category) set.add(b.category);
    }
    return Array.from(set);
  }, [books]);

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  function handleAddToCart(book) {
    setCart((prev) => {
      const existing = prev.find((i) => i.id === book.id);
      if (existing) {
        if (existing.quantity >= book.stock) {
          showBanner('error', `Only ${book.stock} copies of "${book.title}" are in stock.`);
          return prev;
        }
        return prev.map((i) => (i.id === book.id ? { ...i, quantity: i.quantity + 1 } : i));
      }
      return [...prev, { ...book, quantity: 1 }];
    });
    showBanner('success', `Added "${book.title}" to your demo cart.`);
  }

  function handleUpdateQty(bookId, nextQty) {
    if (nextQty <= 0) {
      setCart((prev) => prev.filter((i) => i.id !== bookId));
      return;
    }
    setCart((prev) =>
      prev.map((i) => (i.id === bookId ? { ...i, quantity: Math.min(nextQty, i.stock) } : i))
    );
  }

  function handleRemoveFromCart(bookId) {
    setCart((prev) => prev.filter((i) => i.id !== bookId));
  }

  async function handleQuickOrder(book) {
    setOrderingId(book.id);
    try {
      const res = await bookstoreApi.placeOrder({ bookIds: [book.id] });
      showBanner(
        'success',
        `${res.message}! Order ${res.orderId} confirmed for "${book.title}" ($${Number(
          res.totalAmount ?? book.price
        ).toFixed(2)}).`
      );
      setSelectedBook(null);
      await loadBooks();
    } catch (err) {
      showBanner('error', `Order failed: ${err.message}`);
    } finally {
      setOrderingId(null);
    }
  }

  async function handleSubmitCartOrder(payload) {
    setSubmittingCart(true);
    try {
      const res = await bookstoreApi.placeOrder(payload);
      setCart([]);
      setCartOpen(false);
      showBanner(
        'success',
        `${res.message}! Order ${res.orderId} placed (Total: $${Number(res.totalAmount).toFixed(2)}).`
      );
      await Promise.all([loadBooks(), loadOrders()]);
      return true;
    } catch (err) {
      showBanner('error', `Checkout failed: ${err.message}`);
      return false;
    } finally {
      setSubmittingCart(false);
    }
  }

  async function handleSaveBook(payload) {
    setSavingBook(true);
    try {
      if (editingBook) {
        const updated = await bookstoreApi.updateBook(editingBook.id, payload);
        showBanner('success', `Updated "${updated.title}".`);
      } else {
        const created = await bookstoreApi.createBook(payload);
        showBanner('success', `Added "${created.title}" to the catalogue.`);
      }
      setFormOpen(false);
      setEditingBook(null);
      await loadBooks();
    } finally {
      setSavingBook(false);
    }
  }

  async function handleDeleteBook(book) {
    if (!window.confirm(`Remove "${book.title}" from the bookstore catalogue?`)) return;
    try {
      await bookstoreApi.deleteBook(book.id);
      setSelectedBook(null);
      showBanner('success', `Removed "${book.title}" from the catalogue.`);
      await loadBooks();
    } catch (err) {
      showBanner('error', err.message);
    }
  }

  return (
    <div className="app-shell">
      <header className="hero-header">
        <div className="container header-content">
          <div className="brand-block">
            <span className="brand-pill">SSED AI316B · Kubernetes &amp; Observability</span>
            <h1>Campus Online Bookstore</h1>
            <p>Browse cloud-native textbooks, inspect details, and place persisted demo orders.</p>
          </div>

          <div className="header-actions">
            <button
              type="button"
              className="btn btn-light"
              onClick={() => {
                setEditingBook(null);
                setFormOpen(true);
              }}
            >
              + Add Book
            </button>
            <button
              type="button"
              className="btn btn-accent"
              onClick={() => setCartOpen(true)}
            >
              Cart ({cartCount})
            </button>
          </div>
        </div>

        <nav className="container nav-tabs" aria-label="Primary sections">
          <button
            type="button"
            className={`tab-btn ${activeTab === 'catalogue' ? 'active' : ''}`}
            onClick={() => setActiveTab('catalogue')}
          >
            Catalogue ({books.length})
          </button>
          <button
            type="button"
            className={`tab-btn ${activeTab === 'orders' ? 'active' : ''}`}
            onClick={() => setActiveTab('orders')}
          >
            Orders History
          </button>
          <button
            type="button"
            className={`tab-btn ${activeTab === 'monitoring' ? 'active' : ''}`}
            onClick={() => setActiveTab('monitoring')}
          >
            Observability &amp; Metrics
          </button>
        </nav>
      </header>

      <main className="container main-content">
        {banner && (
          <div className={`alert ${banner.type === 'error' ? 'alert-error' : 'alert-success'}`}>
            <span>{banner.text}</span>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setBanner(null)}
              aria-label="Dismiss notification"
            >
              ✕
            </button>
          </div>
        )}

        {activeTab === 'catalogue' && (
          <>
            <section className="toolbar">
              <div className="search-wrap">
                <input
                  type="search"
                  placeholder="Search by title, author, category, or ISBN..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  aria-label="Search books"
                />
              </div>

              <div className="filter-controls">
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  aria-label="Filter by category"
                >
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c === 'All' ? 'All Categories' : c}
                    </option>
                  ))}
                </select>

                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                  aria-label="Sort books"
                >
                  <option value="id">Featured Order</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                  <option value="title">Title: A to Z</option>
                  <option value="newest">Newest Added</option>
                </select>
              </div>
            </section>

            {loadingBooks ? (
              <div className="loading-box">Loading bookstore catalogue...</div>
            ) : books.length === 0 ? (
              <div className="empty-state panel">
                <h3>No books match your filters</h3>
                <p className="muted">Try clearing the search query or adding a new book.</p>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setSearch('');
                    setCategory('All');
                  }}
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <section className="books-grid">
                {books.map((book) => (
                  <BookCard
                    key={book.id}
                    book={book}
                    onViewDetails={setSelectedBook}
                    onAddToCart={handleAddToCart}
                    onQuickOrder={handleQuickOrder}
                    orderingId={orderingId}
                  />
                ))}
              </section>
            )}
          </>
        )}

        {activeTab === 'orders' && (
          <OrdersView orders={orders} loading={loadingOrders} onRefresh={loadOrders} />
        )}

        {activeTab === 'monitoring' && <MonitoringView />}
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <span>React + Vite Frontend · Node.js / Express API · PostgreSQL</span>
          <span>Prometheus /metrics · Grafana Monitoring · Kubernetes Ready</span>
        </div>
      </footer>

      <BookDetailModal
        book={selectedBook}
        onClose={() => setSelectedBook(null)}
        onAddToCart={handleAddToCart}
        onQuickOrder={handleQuickOrder}
        onEdit={(b) => {
          setSelectedBook(null);
          setEditingBook(b);
          setFormOpen(true);
        }}
        onDelete={handleDeleteBook}
        orderingId={orderingId}
      />

      <BookFormModal
        isOpen={formOpen}
        initialBook={editingBook}
        onClose={() => {
          setFormOpen(false);
          setEditingBook(null);
        }}
        onSave={handleSaveBook}
        saving={savingBook}
      />

      <CartDrawer
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        cart={cart}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveFromCart}
        onSubmitOrder={handleSubmitCartOrder}
        submitting={submittingCart}
      />
    </div>
  );
}
