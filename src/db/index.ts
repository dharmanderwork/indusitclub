import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool, type PoolConfig } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

function buildPoolConfig(): PoolConfig {
  const databaseUrl = (process.env['DATABASE_URL'] ?? '').trim();
  const base: PoolConfig = {
    max: process.env['VERCEL'] ? 5 : 10,
    connectionTimeoutMillis: 10000,
    idleTimeoutMillis: 30000,
    allowExitOnIdle: true,
  };

  if (databaseUrl) {
    const isLocal = /localhost|127\.0\.0\.1/i.test(databaseUrl);
    const normalizedUrl = isLocal
      ? databaseUrl
      : databaseUrl.replace(/([?&])sslmode=(prefer|require|verify-ca)\b/i, '$1sslmode=verify-full');
    return {
      ...base,
      connectionString: normalizedUrl,
      ssl: isLocal ? false : { rejectUnauthorized: true },
    };
  }

  return {
    ...base,
    host: process.env['SQL_HOST'],
    user: process.env['SQL_USER'],
    password: process.env['SQL_PASSWORD'],
    database: process.env['SQL_DB_NAME'],
  };
}

export const createPool = () => {
  if (!global._postgresPool) {
    global._postgresPool = new Pool(buildPoolConfig());

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

const pool = createPool();
export const db = drizzle(pool, { schema });
