import { Router } from 'express';
import { bookstoreBooksCatalogGauge } from '../metrics/prometheus.js';

function parsePositiveInt(value) {
  const num = Number(value);
  return Number.isInteger(num) && num > 0 ? num : null;
}

function validateBookPayload(body, isPartial = false) {
  const errors = [];
  const { title, author, price, category, isbn, published_year, stock, description } = body || {};

  if (!isPartial || title !== undefined) {
    if (typeof title !== 'string' || title.trim().length < 2) {
      errors.push('title must be at least 2 characters');
    }
  }
  if (!isPartial || author !== undefined) {
    if (typeof author !== 'string' || author.trim().length < 2) {
      errors.push('author must be at least 2 characters');
    }
  }
  if (price !== undefined) {
    const parsedPrice = Number(price);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      errors.push('price must be a non-negative number');
    }
  }
  if (stock !== undefined) {
    const parsedStock = Number(stock);
    if (!Number.isInteger(parsedStock) || parsedStock < 0) {
      errors.push('stock must be a non-negative integer');
    }
  }
  if (published_year !== undefined && published_year !== null && published_year !== '') {
    const parsedYear = Number(published_year);
    if (!Number.isInteger(parsedYear) || parsedYear < 1900 || parsedYear > 2100) {
      errors.push('published_year must be a valid year between 1900 and 2100');
    }
  }

  return {
    errors,
    normalized: {
      title: typeof title === 'string' ? title.trim() : undefined,
      author: typeof author === 'string' ? author.trim() : undefined,
      price: price !== undefined ? Number(price) : undefined,
      category: typeof category === 'string' && category.trim() ? category.trim() : undefined,
      isbn: typeof isbn === 'string' ? isbn.trim() : undefined,
      published_year:
        published_year !== undefined && published_year !== ''
          ? Number(published_year)
          : undefined,
      stock: stock !== undefined ? Number(stock) : undefined,
      description: typeof description === 'string' ? description.trim() : undefined,
    },
  };
}

export function createBooksRouter(pool) {
  const router = Router();

  // GET /api/books - list all books with optional search, category, and sort
  router.get('/', async (req, res, next) => {
    try {
      const { search = '', category = '', sort = 'id' } = req.query;
      const conditions = [];
      const params = [];

      if (typeof search === 'string' && search.trim()) {
        params.push(`%${search.trim().toLowerCase()}%`);
        const idx = params.length;
        conditions.push(
          `(LOWER(title) LIKE $${idx} OR LOWER(author) LIKE $${idx} OR LOWER(isbn) LIKE $${idx} OR LOWER(category) LIKE $${idx})`
        );
      }

      if (typeof category === 'string' && category.trim() && category !== 'All') {
        params.push(category.trim());
        conditions.push(`category = $${params.length}`);
      }

      const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
      const sortMap = {
        id: 'id ASC',
        price_asc: 'price ASC, id ASC',
        price_desc: 'price DESC, id ASC',
        title: 'title ASC',
        newest: 'created_at DESC, id DESC',
      };
      const orderBy = sortMap[sort] || 'id ASC';

      const result = await pool.query(
        `SELECT id, title, author, price, category, isbn, published_year, stock, description, created_at
         FROM books ${whereClause} ORDER BY ${orderBy}`,
        params
      );

      res.json(result.rows);
    } catch (err) {
      next(err);
    }
  });

  // GET /api/books/:id - get single book details
  router.get('/:id', async (req, res, next) => {
    try {
      const id = parsePositiveInt(req.params.id);
      if (!id) {
        return res.status(400).json({ error: 'Invalid book ID' });
      }

      const result = await pool.query(
        `SELECT id, title, author, price, category, isbn, published_year, stock, description, created_at
         FROM books WHERE id = $1`,
        [id]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Book not found' });
      }

      return res.json(result.rows[0]);
    } catch (err) {
      return next(err);
    }
  });

  // POST /api/books - create a new book in the catalogue
  router.post('/', async (req, res, next) => {
    try {
      const { errors, normalized } = validateBookPayload(req.body, false);
      if (errors.length > 0) {
        return res.status(400).json({ error: errors.join('; ') });
      }

      const result = await pool.query(
        `INSERT INTO books (title, author, price, category, isbn, published_year, stock, description)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING *`,
        [
          normalized.title,
          normalized.author,
          normalized.price ?? 0,
          normalized.category ?? 'General',
          normalized.isbn ?? '',
          normalized.published_year ?? new Date().getFullYear(),
          normalized.stock ?? 10,
          normalized.description ?? '',
        ]
      );

      const countRes = await pool.query('SELECT COUNT(*) AS count FROM books');
      bookstoreBooksCatalogGauge.set(Number(countRes.rows[0].count));

      return res.status(201).json(result.rows[0]);
    } catch (err) {
      return next(err);
    }
  });

  // PUT /api/books/:id - update book details
  router.put('/:id', async (req, res, next) => {
    try {
      const id = parsePositiveInt(req.params.id);
      if (!id) {
        return res.status(400).json({ error: 'Invalid book ID' });
      }

      const existing = await pool.query('SELECT * FROM books WHERE id = $1', [id]);
      if (existing.rows.length === 0) {
        return res.status(404).json({ error: 'Book not found' });
      }

      const { errors, normalized } = validateBookPayload(req.body, true);
      if (errors.length > 0) {
        return res.status(400).json({ error: errors.join('; ') });
      }

      const current = existing.rows[0];
      const result = await pool.query(
        `UPDATE books
         SET title = $1, author = $2, price = $3, category = $4,
             isbn = $5, published_year = $6, stock = $7, description = $8
         WHERE id = $9
         RETURNING *`,
        [
          normalized.title ?? current.title,
          normalized.author ?? current.author,
          normalized.price ?? current.price,
          normalized.category ?? current.category,
          normalized.isbn ?? current.isbn,
          normalized.published_year ?? current.published_year,
          normalized.stock ?? current.stock,
          normalized.description ?? current.description,
          id,
        ]
      );

      return res.json(result.rows[0]);
    } catch (err) {
      return next(err);
    }
  });

  // DELETE /api/books/:id - remove book if not referenced by orders
  router.delete('/:id', async (req, res, next) => {
    try {
      const id = parsePositiveInt(req.params.id);
      if (!id) {
        return res.status(400).json({ error: 'Invalid book ID' });
      }

      const orderRef = await pool.query(
        'SELECT COUNT(*) AS count FROM order_items WHERE book_id = $1',
        [id]
      );
      if (Number(orderRef.rows[0].count) > 0) {
        return res.status(409).json({
          error: 'Cannot delete a book that appears in placed orders. Update stock to 0 instead.',
        });
      }

      const result = await pool.query('DELETE FROM books WHERE id = $1 RETURNING id', [id]);
      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Book not found' });
      }

      const countRes = await pool.query('SELECT COUNT(*) AS count FROM books');
      bookstoreBooksCatalogGauge.set(Number(countRes.rows[0].count));

      return res.json({ message: 'Book deleted', id });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
