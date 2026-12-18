import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { newDb } from 'pg-mem';
import { initDb } from '../src/db/pool.js';
import { createApp } from '../src/app.js';

describe('Online Bookstore Backend API', () => {
  let server;
  let baseUrl;
  let pool;

  before(async () => {
    const mem = newDb();
    const pgAdapter = mem.adapters.createPg();
    pool = new pgAdapter.Pool();
    await initDb(pool);

    const app = createApp(pool);
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await pool.end();
  });

  it('GET /health returns ok with database connected', async () => {
    const res = await fetch(`${baseUrl}/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'ok');
    assert.equal(body.database, 'connected');
  });

  it('GET /health/live returns alive', async () => {
    const res = await fetch(`${baseUrl}/health/live`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'alive');
  });

  it('GET /api/books returns seeded catalogue and supports search & category filters', async () => {
    const res = await fetch(`${baseUrl}/api/books`);
    assert.equal(res.status, 200);
    const books = await res.json();
    assert.ok(Array.isArray(books));
    assert.equal(books.length, 8);
    assert.equal(books[0].title, 'The Kubernetes Book');

    const searchRes = await fetch(`${baseUrl}/api/books?search=kleppmann`);
    const searched = await searchRes.json();
    assert.equal(searched.length, 1);
    assert.equal(searched[0].title, 'Designing Data-Intensive Applications');

    const catRes = await fetch(`${baseUrl}/api/books?category=${encodeURIComponent('Databases')}`);
    const byCategory = await catRes.json();
    assert.equal(byCategory.length, 1);
    assert.equal(byCategory[0].title, 'Database Internals');
  });

  it('GET /api/books/:id returns single book and handles invalid/missing IDs', async () => {
    const res = await fetch(`${baseUrl}/api/books/1`);
    assert.equal(res.status, 200);
    const book = await res.json();
    assert.equal(book.id, 1);

    const notFound = await fetch(`${baseUrl}/api/books/9999`);
    assert.equal(notFound.status, 404);

    const badId = await fetch(`${baseUrl}/api/books/abc`);
    assert.equal(badId.status, 400);
  });

  it('POST, PUT, DELETE /api/books validates inputs and performs full CRUD', async () => {
    const invalidRes = await fetch(`${baseUrl}/api/books`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'A', price: -5 }),
    });
    assert.equal(invalidRes.status, 400);

    const createRes = await fetch(`${baseUrl}/api/books`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Kubernetes Patterns',
        author: 'Bilgin Ibryam',
        price: 36.5,
        category: 'Cloud & Kubernetes',
        stock: 14,
        isbn: '978-1098131685',
        published_year: 2023,
        description: 'Reusable patterns for cloud-native Kubernetes workloads.',
      }),
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    assert.equal(created.title, 'Kubernetes Patterns');

    const updateRes = await fetch(`${baseUrl}/api/books/${created.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ price: 38.0, stock: 20 }),
    });
    assert.equal(updateRes.status, 200);
    const updated = await updateRes.json();
    assert.equal(Number(updated.price), 38);
    assert.equal(updated.stock, 20);

    const delRes = await fetch(`${baseUrl}/api/books/${created.id}`, { method: 'DELETE' });
    assert.equal(delRes.status, 200);
  });

  it('POST /api/orders supports starter bookIds and cart items, updates stock, and lists orders', async () => {
    // Starter contract: { bookIds: [1] }
    const starterOrderRes = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookIds: [1] }),
    });
    assert.equal(starterOrderRes.status, 201);
    const starterOrder = await starterOrderRes.json();
    assert.equal(starterOrder.message, 'Demo order accepted');
    assert.match(starterOrder.orderId, /^ORD-/);
    assert.deepEqual(starterOrder.bookIds, [1]);

    // Rich cart contract
    const cartOrderRes = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: 'Aarav Sharma',
        customerEmail: 'aarav@university.edu',
        items: [
          { bookId: 1, quantity: 2 },
          { bookId: 2, quantity: 1 },
        ],
        notes: 'Semester textbook bundle',
      }),
    });
    const cartOrder = await cartOrderRes.json();
    assert.equal(cartOrderRes.status, 201, JSON.stringify(cartOrder));
    assert.equal(cartOrder.totalAmount, Number((29.99 * 2 + 45.0).toFixed(2)));

    // Verify stock decremented (25 - 1 - 2 = 22)
    const book1Res = await fetch(`${baseUrl}/api/books/1`);
    const book1 = await book1Res.json();
    assert.equal(book1.stock, 22);

    // Verify GET /api/orders lists both orders
    const ordersRes = await fetch(`${baseUrl}/api/orders`);
    assert.equal(ordersRes.status, 200);
    const orders = await ordersRes.json();
    assert.equal(orders.length, 2);
    assert.equal(orders[0].customerName, 'Aarav Sharma');
  });

  it('POST /api/simulate-error returns 500 and /metrics exposes Prometheus metrics with status_code labels', async () => {
    const errRes = await fetch(`${baseUrl}/api/simulate-error`, { method: 'POST' });
    assert.equal(errRes.status, 500);

    const metricsRes = await fetch(`${baseUrl}/metrics`);
    assert.equal(metricsRes.status, 200);
    const metricsText = await metricsRes.text();
    assert.match(metricsText, /http_requests_total/);
    assert.match(metricsText, /status_code="200"/);
    assert.match(metricsText, /status_code="500"/);
    assert.match(metricsText, /http_request_duration_seconds/);
    assert.match(metricsText, /bookstore_orders_total/);
    assert.match(metricsText, /process_cpu_/);
  });

  it('prevents deleting a book referenced by existing orders (409) and handles DB failure on /health (503)', async () => {
    // Book ID 1 was ordered in an earlier test
    const delReferenced = await fetch(`${baseUrl}/api/books/1`, { method: 'DELETE' });
    assert.equal(delReferenced.status, 409);

    // Verify /health returns 503 when DB throws
    const brokenApp = createApp({
      query: async () => {
        throw new Error('ECONNREFUSED');
      },
    });
    const brokenServer = await new Promise((resolve) => {
      const s = brokenApp.listen(0, '127.0.0.1', () => resolve(s));
    });
    try {
      const port = brokenServer.address().port;
      const healthRes = await fetch(`http://127.0.0.1:${port}/health`);
      assert.equal(healthRes.status, 503);
      const body = await healthRes.json();
      assert.equal(body.status, 'error');
      assert.equal(body.database, 'disconnected');
    } finally {
      await new Promise((resolve) => brokenServer.close(resolve));
    }
  });
});
