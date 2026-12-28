// Centralised, validated environment configuration.
//
// Every other module imports configuration from here - no module reads
// `process.env` directly. Invalid production configuration fails fast at
// startup instead of surfacing as a confusing runtime error later.

// Load a local `.env` when one exists. This must never break startup: on
// Cloudflare Workers there is no filesystem/`.env`, and configuration arrives
// through Worker bindings (bridged into `process.env` by src/worker.mjs).
try {
  require('dotenv').config({ quiet: true });
} catch {
  // No `.env` file available (e.g. Workers runtime) - ignore.
}

const NODE_ENV = process.env.NODE_ENV || 'development';
const isProduction = NODE_ENV === 'production';
const isTest = NODE_ENV === 'test';

// The runtime the code is executing in. Cloudflare Workers identify themselves
// through `navigator.userAgent`; everything else (local Node dev, Jest) is
// treated as `node`. Some dependencies expose a different implementation per
// runtime (notably Firebase token verification), so the distinction matters.
function detectRuntime() {
  if (process.env.KHETBHAV_RUNTIME) return process.env.KHETBHAV_RUNTIME;
  try {
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.userAgent === 'string' &&
      navigator.userAgent.includes('Cloudflare-Workers')
    ) {
      return 'workers';
    }
  } catch {
    // `navigator` is unavailable - fall through to the Node default.
  }
  return 'node';
}

const runtime = detectRuntime();

function toBool(value, fallback = false) {
  if (value === undefined || value === null || value === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase());
}

function toInt(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function toList(value, fallback = []) {
  if (!value) return fallback;
  return String(value)
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

const databaseUrl = process.env.DATABASE_URL || '';
const databaseDriver = (process.env.DATABASE_DRIVER || (databaseUrl ? 'postgres' : 'memory')).toLowerCase();

const firebase = {
  projectId: process.env.FIREBASE_PROJECT_ID || '',
  clientEmail: process.env.FIREBASE_CLIENT_EMAIL || '',
  privateKey: (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n'),
};
// On Cloudflare Workers, token verification uses jose against Google's public
// JWKS - which only requires the project ID. The Admin SDK (clientEmail +
// privateKey) is used on Node only and is never loaded inside a Worker.
firebase.configured = runtime === 'workers'
  ? Boolean(firebase.projectId)
  : Boolean(firebase.projectId && firebase.clientEmail && firebase.privateKey);

const allowDevAuth = toBool(process.env.ALLOW_DEV_AUTH, false);
const requestedAuthMode = (process.env.AUTH_MODE || '').toLowerCase();
const authMode = requestedAuthMode || (firebase.configured ? 'firebase' : 'dev');

const config = {
  nodeEnv: NODE_ENV,
  isProduction,
  isTest,
  runtime,
  port: toInt(process.env.PORT, 5000),
  apiPrefix: process.env.API_PREFIX || '/api',
  corsOrigins: toList(process.env.CORS_ORIGINS, ['http://localhost:5173', 'http://localhost:4173']),
  logLevel: process.env.LOG_LEVEL || 'info',
  rateLimit: {
    windowMs: toInt(process.env.RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000),
    max: toInt(process.env.RATE_LIMIT_MAX, 300),
  },
  database: {
    driver: databaseDriver,
    // Dynamic getter: reads process.env.DATABASE_URL at access time, not at
    // module load. This is required because the Hyperdrive connection string
    // is set lazily on the first request (see src/app.js ensureInitialized),
    // AFTER this module has already been evaluated.
    get url() { return process.env.DATABASE_URL || ''; },
    ssl: toBool(process.env.DATABASE_SSL, true),
  },
  auth: {
    mode: authMode,
    allowDevAuth,
    devSecret: process.env.DEV_AUTH_SECRET || 'change-me-local-dev-secret',
    firebase,
  },
  // Demonstration seeding is permitted in development/test only; it is forced
  // off in production so no synthetic business data can ever be published.
  enableDemoSeed: NODE_ENV === 'production' ? false : toBool(process.env.ENABLE_DEMO_SEED, true),
};

// --- Fail fast on unsafe production configuration ---------------------------
function validate() {
  const errors = [];

  if (!['memory', 'postgres'].includes(config.database.driver)) {
    errors.push(`DATABASE_DRIVER must be 'memory' or 'postgres' (received '${config.database.driver}').`);
  }
  if (!['firebase', 'dev'].includes(config.auth.mode)) {
    errors.push(`AUTH_MODE must be 'firebase' or 'dev' (received '${config.auth.mode}').`);
  }

  if (config.isProduction) {
    if (config.auth.mode === 'dev' || config.auth.allowDevAuth) {
      errors.push('Dev authentication cannot be enabled when NODE_ENV=production.');
    }
    if (config.auth.mode === 'firebase' && !firebase.configured) {
      errors.push('AUTH_MODE=firebase requires FIREBASE_PROJECT_ID (and FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY on Node).');
    }
    if (config.database.driver === 'memory') {
      errors.push('The in-memory database driver cannot be used when NODE_ENV=production.');
    }
    if (config.database.driver === 'postgres' && !config.database.url) {
      errors.push('DATABASE_DRIVER=postgres requires DATABASE_URL.');
    }
  } else if (config.auth.mode === 'dev' && !config.auth.allowDevAuth) {
    // Local mode is fine, but make the requirement explicit for humans.
    errors.push('Dev authentication requires ALLOW_DEV_AUTH=true (local development only).');
  }

  if (errors.length > 0) {
    throw new Error(`Invalid environment configuration:\n - ${errors.join('\n - ')}`);
  }
}

module.exports = { ...config, validate };
