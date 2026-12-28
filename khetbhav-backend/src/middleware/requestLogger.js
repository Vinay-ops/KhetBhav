// HTTP request logging via morgan, silenced during tests.

const morgan = require('morgan');
const config = require('../config/environment');

const requestLogger = config.isTest
  ? (req, res, next) => next()
  : morgan(':method :url :status :response-time ms - :res[content-length]', {
      skip: (req) => req.path === '/health',
    });

module.exports = requestLogger;
