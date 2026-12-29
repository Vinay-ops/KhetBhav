// PostgreSQL connection management (Supabase-hosted Postgres).
//
// The pool is created lazily so that the in-memory driver never needs `pg`.
// Only the `postgres` repository implementation talks to this module.

const { Pool, types } = require('pg');
const config = require('./environment');

// Deterministic type coercion so the API always emits plain JSON values:
//   DATE (1082)           -> 'YYYY-MM-DD' string
//   NUMERIC (1700)        -> Number
//   TIMESTAMP (1114)      -> ISO string
//   TIMESTAMPTZ (1184)    -> ISO string
types.setTypeParser(1082, (value) => value);
types.setTypeParser(1700, (value) => (value === null ? null : Number(value)));
types.setTypeParser(1114, (value) => (value === null ? null : new Date(`${value}Z`).toISOString()));
types.setTypeParser(1184, (value) => (value === null ? null : new Date(value).toISOString()));

let pool = null;

function getPool() {
  if (pool) return pool;
  if (!config.database.url) {
    throw new Error('DATABASE_URL is not configured but the postgres driver is active.');
  }
  pool = new Pool({
    connectionString: config.database.url,
    ssl: config.database.ssl ? { rejectUnauthorized: false } : false,
    max: 10,
    idleTimeoutMillis: isWorkersRuntime() ? 1000 : 30000,
    connectionTimeoutMillis: 5000,
  });
  pool.on('error', (error) => {
    // Never crash the process on an idle-client error; log and continue.
    // eslint-disable-next-line no-console
    console.error('[db] unexpected idle client error:', error.message);
  });
  return pool;
}

function isWorkersRuntime() {
  return process.env.KHETBHAV_RUNTIME === 'workers';
}

async function query(text, params) {
  return getPool().query(text, params);
}

async function withTransaction(handler) {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const result = await handler(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function close() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

module.exports = { getPool, query, withTransaction, close, driver: config.database.driver };
