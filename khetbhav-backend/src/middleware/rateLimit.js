// Rate limiting. Disabled during tests so the suite is not throttled.
//
// The limiter (and its in-memory store) is created lazily on the first request
// rather than at module load. Cloudflare Workers forbid asynchronous I/O and
// random-value generation in the global scope, and `express-rate-limit`
// performs exactly that when its store initialises - so building it here would
// crash the Worker on cold start.

const rateLimit = require('express-rate-limit');
const config = require('../config/environment');

let limiter = null;

function buildLimiter() {
  return rateLimit({
    windowMs: config.rateLimit.windowMs,
    max: config.rateLimit.max,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => config.isTest,
    message: {
      error: {
        code: 'RATE_LIMITED',
        message: 'Too many requests. Please slow down and try again shortly.',
      },
    },
  });
}

function apiLimiter(req, res, next) {
  if (config.isTest) return next();
  if (!limiter) limiter = buildLimiter();
  return limiter(req, res, next);
}

module.exports = { apiLimiter };
