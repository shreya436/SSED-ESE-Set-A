import { config } from './config/env.js';
import { createPool, initDb } from './db/pool.js';
import { createApp } from './app.js';

const pool = createPool();
const app = createApp(pool);

async function start() {
  try {
    await initDb(pool);
    const server = app.listen(config.port, '0.0.0.0', () => {
      console.log(`Bookstore API listening on http://0.0.0.0:${config.port}`);
    });

    const shutdown = async (signal) => {
      console.log(`Received ${signal}, shutting down gracefully...`);
      server.close(async () => {
        await pool.end().catch(() => {});
        process.exit(0);
      });
      setTimeout(() => process.exit(1), 10000).unref();
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  } catch (err) {
    console.error('Database initialization failed:', err);
    process.exit(1);
  }
}

start();
