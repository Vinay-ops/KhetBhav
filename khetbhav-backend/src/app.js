// Express application factory.
//
// Security, parsing, logging and rate limiting are configured once here; the
// API surface is assembled by routes/index.js. `createApp()` is exported
// separately from the HTTP server so tests can drive the app in-process.

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');

const config = require('./config/environment');
const { buildApiRouter } = require('./routes');
const requestLogger = require('./middleware/requestLogger');
const { apiLimiter } = require('./middleware/rateLimit');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');
const healthRoutes = require('./routes/healthRoutes');

// The Worker `env` object (passed from worker.mjs via createApp({ env })).
// Used to read the Hyperdrive connection string lazily on the first request.
let workerEnv = null;

function corsOrigin(origin, callback) {
  // Non-browser clients (curl, mobile) send no Origin header - allow them.
  if (!origin) return callback(null, true);
  if (config.corsOrigins.includes('*') || config.corsOrigins.includes(origin)) {
    return callback(null, true);
  }
  return callback(null, false);
}

// Configuration is validated on the first request rather than at module load.
// Cloudflare evaluates a Worker's top-level code when uploading a version -
// before secrets are bound - so validating in global scope would fail the
// deployment. Doing it here keeps the fail-fast guarantee (unsafe production
// configuration is rejected explicitly) without breaking the deploy.
//
// Hyperdrive initialization is also deferred to the first request: accessing
// `env.HYPERDRIVE.connectionString` triggers async I/O which Cloudflare
// disallows in global scope (at version-upload time). Inside a request handler
// async I/O is permitted.
let initialized = false;
function ensureInitialized(req, res, next) {
  if (initialized) return next();
  try {
    // Read the Hyperdrive connection string before validation so config.validate()
    // sees a non-empty DATABASE_URL when the postgres driver is active.
    if (workerEnv?.HYPERDRIVE?.connectionString) {
      process.env.DATABASE_URL = workerEnv.HYPERDRIVE.connectionString;
    }
    config.validate();
    initialized = true;
    return next();
  } catch (error) {
    return next(error);
  }
}

function createApp(options = {}) {
  workerEnv = options.env || null;
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(ensureInitialized);
  app.use(helmet());
  app.use(cors({ origin: corsOrigin, credentials: true }));
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false }));

  app.use(requestLogger);
  app.use(apiLimiter);

  // Status endpoint at the root (in addition to the versioned one).
  app.use('/health', healthRoutes);

  app.use(config.apiPrefix, buildApiRouter());

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
