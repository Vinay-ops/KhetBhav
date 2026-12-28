// 404 handler for unmatched routes. Runs after every router is mounted.

const ApiError = require('../utils/ApiError');

function notFound(req, res, next) {
  next(ApiError.notFound(`Route ${req.method} ${req.originalUrl} was not found.`));
}

module.exports = notFound;
