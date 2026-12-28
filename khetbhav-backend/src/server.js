// HTTP server entry point.

const config = require('./config/environment');
const { createApp } = require('./app');
const { close: closeDatabase } = require('./config/database');
const logger = require('./utils/logger');

function start() {
  // Fail fast on unsafe/invalid configuration before binding a port.
  config.validate();

  const app = createApp();
  const server = app.listen(config.port, () => {
    logger.info('KhetBhav API started', {
      port: config.port,
      apiPrefix: config.apiPrefix,
      environment: config.nodeEnv,
      databaseDriver: config.database.driver,
      authMode: config.auth.mode,
      firebaseConfigured: config.auth.firebase.configured,
      demoSeedEnabled: config.enableDemoSeed,
    });

    if (!config.isProduction && config.auth.mode === 'dev') {
      logger.warn('Development authentication is active. Request a token at POST /api/auth/dev-token. Never enable this in production.');
    }
  });

  const shutdown = async (signal) => {
    logger.info('Shutting down', { signal });
    server.close(async () => {
      try {
        await closeDatabase();
      } finally {
        process.exit(0);
      }
    });
    // Force-exit if graceful shutdown stalls.
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  return server;
}

if (require.main === module) {
  start();
}

module.exports = { start };
