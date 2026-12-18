import { Router } from 'express';
import { bookstoreOrdersTotal } from '../metrics/prometheus.js';

/**
 * Normalize order payload supporting both:
 *   1) Starter API contract: { bookIds: [1, 2], customerName?, customerEmail?, notes? }
 *   2) Cart API contract: { items: [{ bookId: 1, quantity: 2 }], customerName?, customerEmail?, notes? }
 */
function normalizeOrderItems(body) {
  const quantities = new Map();

  if (Array.isArray(body?.items) && body.items.length > 0) {
    for (const item of body.items) {
      const bookId = Number(item?.bookId);
      const quantity = Number(item?.quantity ?? 1);
      if (!Number.isInteger(bookId) || bookId <= 0) {
        return { error: 'Each order item must have a valid positive integer bookId' };
      }
      if (!Number.isInteger(quantity) || quantity <= 0 || quantity > 50) {
        return { error: 'Each order item quantity must be an integer between 1 and 50' };
      }
      quantities.set(bookId, (quantities.get(bookId) || 0) + quantity);
    }
  } else if (Array.isArray(body?.bookIds) && body.bookIds.length > 0) {
    for (const rawId of body.bookIds) {
      const bookId = Number(rawId);
      if (!Number.isInteger(bookId) || bookId <= 0) {
        return { error: 'bookIds must contain valid positive integers' };
      }
      quantities.set(bookId, (quantities.get(bookId) || 0) + 1);
    }
  } else {
    return { error: 'At least one book must be included in bookIds or items' };
  }

  return {
    items: Array.from(quantities.entries()).map(([bookId, quantity]) => ({ bookId, quantity })),
  };
}

export function createOrdersRouter(pool) {
  const router = Router();

  // GET /api/orders - list recent demo orders with their line items
  router.get('/', async (_req, res, next) => {
    try {
      const ordersRes = await pool.query(
        `SELECT id, order_code, customer_name, customer_email, total_amount, status, notes, created_at
         FROM orders
         ORDER BY id DESC
         LIMIT 50`
      );

      if (ordersRes.rows.length === 0) {
        return res.json([]);
      }

      const orderIds = ordersRes.rows.map((o) => o.id);
      const placeholders = orderIds.map((_, i) => `$${i + 1}`).join(',');
      const itemsRes = await pool.query(
        `SELECT order_id, book_id, book_title, quantity, unit_price
         FROM order_items
         WHERE order_id IN (${placeholders})
         ORDER BY id ASC`,
        orderIds
      );

      const itemsByOrder = new Map();
      for (const row of itemsRes.rows) {
        if (!itemsByOrder.has(row.order_id)) itemsByOrder.set(row.order_id, []);
        itemsByOrder.get(row.order_id).push({
          bookId: row.book_id,
          title: row.book_title,
          quantity: row.quantity,
          unitPrice: Number(row.unit_price),
        });
      }

      const orders = ordersRes.rows.map((o) => ({
        id: o.id,
        orderId: o.order_code,
        customerName: o.customer_name,
        customerEmail: o.customer_email,
        totalAmount: Number(o.total_amount),
        status: o.status,
        notes: o.notes,
        createdAt: o.created_at,
        items: itemsByOrder.get(o.id) || [],
      }));

      return res.json(orders);
    } catch (err) {
      return next(err);
    }
  });

  // POST /api/orders - place a persisted demo order
  router.post('/', async (req, res, next) => {
    const parsed = normalizeOrderItems(req.body);
    if (parsed.error) {
      bookstoreOrdersTotal.inc({ status: 'invalid' });
      return res.status(400).json({ error: parsed.error });
    }

    const customerName =
      typeof req.body?.customerName === 'string' && req.body.customerName.trim()
        ? req.body.customerName.trim()
        : 'Campus Student';
    const customerEmail =
      typeof req.body?.customerEmail === 'string' && req.body.customerEmail.trim()
        ? req.body.customerEmail.trim()
        : 'student@university.edu';
    const notes = typeof req.body?.notes === 'string' ? req.body.notes.trim() : '';

    if (customerEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
      bookstoreOrdersTotal.inc({ status: 'invalid' });
      return res.status(400).json({ error: 'Please provide a valid email address' });
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const resolvedItems = [];
      let totalAmount = 0;

      for (const reqItem of parsed.items) {
        const bookRes = await client.query(
          'SELECT id, title, price, stock FROM books WHERE id = $1',
          [reqItem.bookId]
        );
        if (bookRes.rows.length === 0) {
          await client.query('ROLLBACK');
          bookstoreOrdersTotal.inc({ status: 'rejected' });
          return res.status(404).json({ error: `Book ID ${reqItem.bookId} not found` });
        }

        const book = bookRes.rows[0];
        if (book.stock < reqItem.quantity) {
          await client.query('ROLLBACK');
          bookstoreOrdersTotal.inc({ status: 'rejected' });
          return res.status(409).json({
            error: `Insufficient stock for "${book.title}" (available: ${book.stock})`,
          });
        }

        const unitPrice = Number(book.price);
        totalAmount += unitPrice * reqItem.quantity;
        resolvedItems.push({
          bookId: book.id,
          title: book.title,
          quantity: reqItem.quantity,
          unitPrice,
          currentStock: Number(book.stock),
        });
      }

      totalAmount = Number(totalAmount.toFixed(2));
      const orderCode = `ORD-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;

      const orderInsert = await client.query(
        `INSERT INTO orders (order_code, customer_name, customer_email, total_amount, status, notes)
         VALUES ($1, $2, $3, $4, 'CONFIRMED', $5)
         RETURNING id, order_code, customer_name, customer_email, total_amount, status, notes, created_at`,
        [orderCode, customerName, customerEmail, totalAmount, notes]
      );
      const orderRow = orderInsert.rows[0];

      for (const item of resolvedItems) {
        await client.query(
          `INSERT INTO order_items (order_id, book_id, book_title, quantity, unit_price)
           VALUES ($1, $2, $3, $4, $5)`,
          [orderRow.id, item.bookId, item.title, item.quantity, item.unitPrice]
        );
        const nextStock = item.currentStock - item.quantity;
        const stockUpdate = await client.query(
          'UPDATE books SET stock = $1 WHERE id = $2 AND stock = $3 RETURNING stock',
          [nextStock, item.bookId, item.currentStock]
        );
        if (stockUpdate.rows.length === 0) {
          await client.query('ROLLBACK');
          bookstoreOrdersTotal.inc({ status: 'rejected' });
          return res.status(409).json({
            error: `Concurrent stock update for "${item.title}". Please retry.`,
          });
        }
      }

      await client.query('COMMIT');
      bookstoreOrdersTotal.inc({ status: 'confirmed' });

      return res.status(201).json({
        message: 'Demo order accepted',
        orderId: orderRow.order_code,
        bookIds: resolvedItems.map((i) => i.bookId),
        items: resolvedItems.map(({ bookId, title, quantity, unitPrice }) => ({
          bookId,
          title,
          quantity,
          unitPrice,
        })),
        customerName: orderRow.customer_name,
        customerEmail: orderRow.customer_email,
        totalAmount: Number(orderRow.total_amount),
        status: orderRow.status,
        createdAt: orderRow.created_at,
      });
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      bookstoreOrdersTotal.inc({ status: 'error' });
      return next(err);
    } finally {
      client.release();
    }
  });

  return router;
}
