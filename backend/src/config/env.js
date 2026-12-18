import dotenv from 'dotenv';

dotenv.config();

/**
 * Resolve PostgreSQL connection configuration from either DATABASE_URL
 * (used in .env / Docker Compose) or individual Kubernetes ConfigMap + Secret env vars.
 */
function buildConnectionConfig() {
  if (process.env.DATABASE_URL) {
    return { connectionString: process.env.DATABASE_URL };
  }

  const host = process.env.DB_HOST || process.env.PGHOST || 'localhost';
  const port = Number(process.env.DB_PORT || process.env.PGPORT || 5432);
  const database = process.env.DB_NAME || process.env.POSTGRES_DB || process.env.PGDATABASE || 'bookstore';
  const user = process.env.DB_USER || process.env.POSTGRES_USER || process.env.PGUSER || 'bookstore';
  const password = process.env.DB_PASSWORD || process.env.POSTGRES_PASSWORD || process.env.PGPASSWORD || 'change-me';

  return { host, port, database, user, password };
}

export const config = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 3000),
  corsOrigin: process.env.CORS_ORIGIN || '*',
  dbClient: process.env.DB_CLIENT || 'postgres',
  db: buildConnectionConfig(),
};
