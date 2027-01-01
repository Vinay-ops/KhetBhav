// Centralised, validated environment configuration.
//
// Every other module imports configuration from here - no module reads
// `process.env` directly. Invalid production configuration fails fast at
// startup instead of surfacing as a confusing runtime error later.

require('dotenv').config();

const NODE_ENV = process.env.NODE_ENV || 'development';
const isProduction = NODE_ENV === 'production';
const isTest = NODE_ENV === 'test';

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
  webApiKey: process.env.FIREBASE_WEB_API_KEY || '',
};
firebase.configured = Boolean(firebase.projectId);

const allowDevAuth = toBool(process.env.ALLOW_DEV_AUTH, false);
const requestedAuthMode = (process.env.AUTH_MODE || '').toLowerCase();
const authMode = requestedAuthMode || (firebase.configured ? 'firebase' : 'dev');

const config = {
  nodeEnv: NODE_ENV,
  isProduction,
  isTest,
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

// --- Mandi price synchronisation -------------------------------------------
// data.gov.in / Agmarknet feed configuration.
// All values are optional: the sync service disables itself gracefully when
// MANDI_PRICE_API_KEY is absent.
const mandiSync = {
  apiKey:        process.env.MANDI_PRICE_API_KEY || '',
  resourceId:    process.env.MANDI_PRICE_RESOURCE_ID || '9ef84268-d588-465a-a308-a864a43d0070',
  baseUrl:       (process.env.MANDI_PRICE_API_BASE_URL || 'https://api.data.gov.in/resource').replace(/\/$/, ''),
  filterState:   process.env.MANDI_PRICE_FILTER_STATE || 'Maharashtra',
  pageLimit:     Math.min(1000, Math.max(10, Number.parseInt(process.env.MANDI_PRICE_PAGE_LIMIT || '500', 10) || 500)),
  adminSecret:   process.env.MANDI_SYNC_ADMIN_SECRET || '',
  cronSchedule:  process.env.MANDI_SYNC_CRON_SCHEDULE || '0 6 * * *',
};
config.mandiSync = mandiSync;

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
    if (config.auth.mode === 'firebase' && !firebase.projectId) {
      errors.push('AUTH_MODE=firebase requires FIREBASE_PROJECT_ID.');
    }
    if (config.auth.mode === 'firebase' && !firebase.webApiKey) {
      errors.push('AUTH_MODE=firebase requires FIREBASE_WEB_API_KEY.');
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
