import pg from 'pg';
import { config } from '../config/env.js';
import { bookstoreBooksCatalogGauge } from '../metrics/prometheus.js';

export const SEED_BOOKS = [
  {
    title: 'The Kubernetes Book',
    author: 'Nigel Poulton',
    price: 29.99,
    category: 'Cloud & Kubernetes',
    isbn: '978-1916585003',
    published_year: 2024,
    stock: 25,
    description:
      'A practical, up-to-date guide to Kubernetes architecture, Pods, Deployments, Services, Ingress, ConfigMaps, Secrets, and production operations.',
  },
  {
    title: 'Designing Data-Intensive Applications',
    author: 'Martin Kleppmann',
    price: 45.0,
    category: 'Distributed Systems',
    isbn: '978-1449373320',
    published_year: 2017,
    stock: 18,
    description:
      'Deep exploration of reliable, scalable, and maintainable data systems covering replication, partitioning, transactions, and stream processing.',
  },
  {
    title: 'Site Reliability Engineering',
    author: 'Betsy Beyer, Chris Jones, Jennifer Petoff',
    price: 39.5,
    category: 'Observability & SRE',
    isbn: '978-1491929124',
    published_year: 2016,
    stock: 15,
    description:
      'How Google runs production systems using SLIs, SLOs, error budgets, monitoring, alerting, and automated incident response.',
  },
  {
    title: 'Prometheus: Up & Running',
    author: 'Julien Pivotto, Brian Brazil',
    price: 42.0,
    category: 'Observability & SRE',
    isbn: '978-1098131142',
    published_year: 2023,
    stock: 20,
    description:
      'Comprehensive coverage of Prometheus instrumentation, PromQL queries, service discovery in Kubernetes, and alert rule engineering.',
  },
  {
    title: 'Docker Deep Dive',
    author: 'Nigel Poulton',
    price: 27.99,
    category: 'Cloud & Kubernetes',
    isbn: '978-1916585256',
    published_year: 2023,
    stock: 30,
    description:
      'Master containerization from image layers and multi-stage builds to container networking, volumes, and production security.',
  },
  {
    title: 'Database Internals',
    author: 'Alex Petrov',
    price: 48.0,
    category: 'Databases',
    isbn: '978-1492040347',
    published_year: 2019,
    stock: 12,
    description:
      'A deep dive into how distributed data systems and storage engines work under the hood, from B-Trees and LSM-Trees to consensus.',
  },
  {
    title: 'Clean Architecture',
    author: 'Robert C. Martin',
    price: 34.99,
    category: 'Software Engineering',
    isbn: '978-0134494166',
    published_year: 2017,
    stock: 22,
    description:
      'Timeless principles of software structure, component boundaries, dependency inversion, and maintainable full-stack system design.',
  },
  {
    title: 'Cloud Native DevOps with Kubernetes',
    author: 'John Arundel, Justin Domingus',
    price: 44.5,
    category: 'Cloud & Kubernetes',
    isbn: '978-1098116828',
    published_year: 2022,
    stock: 16,
    description:
      'Building, deploying, scaling, and observing modern cloud-native applications on Kubernetes clusters with CI/CD pipelines.',
  },
];

export function createPool() {
  return new pg.Pool({
    ...config.db,
    max: 15,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  });
}

/**
 * Initialize PostgreSQL schema and seed starter catalogue when empty.
 */
export async function initDb(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS books (
      id SERIAL PRIMARY KEY,
      title TEXT NOT NULL,
      author TEXT NOT NULL,
      price NUMERIC(10, 2) NOT NULL DEFAULT 0,
      category TEXT NOT NULL DEFAULT 'General',
      isbn TEXT DEFAULT '',
      published_year INTEGER DEFAULT 2024,
      stock INTEGER NOT NULL DEFAULT 10,
      description TEXT DEFAULT '',
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS orders (
      id SERIAL PRIMARY KEY,
      order_code TEXT NOT NULL UNIQUE,
      customer_name TEXT NOT NULL DEFAULT 'Campus Student',
      customer_email TEXT NOT NULL DEFAULT 'student@university.edu',
      total_amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'CONFIRMED',
      notes TEXT DEFAULT '',
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS order_items (
      id SERIAL PRIMARY KEY,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE RESTRICT,
      book_title TEXT NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      unit_price NUMERIC(10, 2) NOT NULL DEFAULT 0
    )
  `);

  const countResult = await pool.query('SELECT COUNT(*) AS count FROM books');
  const existingCount = Number(countResult.rows[0].count);

  if (existingCount === 0) {
    for (const book of SEED_BOOKS) {
      await pool.query(
        `INSERT INTO books (title, author, price, category, isbn, published_year, stock, description)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          book.title,
          book.author,
          book.price,
          book.category,
          book.isbn,
          book.published_year,
          book.stock,
          book.description,
        ]
      );
    }
  }

  const finalCount = await pool.query('SELECT COUNT(*) AS count FROM books');
  bookstoreBooksCatalogGauge.set(Number(finalCount.rows[0].count));
}
