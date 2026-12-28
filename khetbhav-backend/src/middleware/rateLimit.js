// Rate limiting. Disabled during tests so the suite is not throttled.

const rateLimit = require('express-rate-limit');
const config = require('../config/environment');

const apiLimiter = rateLimit({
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

module.exports = { apiLimiter };
