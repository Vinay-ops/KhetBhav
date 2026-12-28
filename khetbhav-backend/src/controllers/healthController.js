// Liveness / readiness endpoint. Never exposes secrets - only coarse status.

const config = require('../config/environment');
const { getRepositories } = require('../repositories');

async function health(req, res) {
  const payload = {
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
    environment: config.nodeEnv,
    database: { driver: config.database.driver },
    auth: { mode: config.auth.mode, firebaseConfigured: config.auth.firebase.configured },
  };

  // Best-effort database readiness probe (only meaningful for PostgreSQL).
  if (config.database.driver === 'postgres') {
    try {
      await getRepositories().users.count({});
      payload.database.connected = true;
    } catch (error) {
      payload.status = 'degraded';
      payload.database.connected = false;
      // Expose the error class + message (no connection string) for diagnosis.
      const msg = error?.message || 'Database is not reachable.';
      payload.database.error = `${error?.code || error?.constructor?.name || 'Error'}: ${msg}`;
      return res.status(503).json(payload);
    }
  } else {
    payload.database.connected = true;
  }

  return res.status(200).json(payload);
}

module.exports = { health };
