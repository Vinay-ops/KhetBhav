// Minimal structured logger.
//
// Kept dependency-free on purpose: the API only needs level-filtered console
// output. In production this can be swapped for a transport without touching
// call sites.

const config = require('../config/environment');

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };
const threshold = LEVELS[config.logLevel] || LEVELS.info;

function write(level, message, meta) {
  if (LEVELS[level] < threshold) return;
  const entry = { level, time: new Date().toISOString(), message };
  if (meta !== undefined) entry.meta = meta;
  const line = JSON.stringify(entry);
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
}

const logger = {
  debug: (message, meta) => write('debug', message, meta),
  info: (message, meta) => write('info', message, meta),
  warn: (message, meta) => write('warn', message, meta),
  error: (message, meta) => write('error', message, meta),
};

module.exports = logger;
