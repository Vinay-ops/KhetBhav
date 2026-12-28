// Centralised error handler - the only place errors are serialised to clients.
//
// Guarantees:
//  - a single response envelope: { error: { code, message, details } }
//  - correct HTTP status codes
//  - no stack traces or database internals ever reach the client

const { ZodError } = require('zod');
const ApiError = require('../utils/ApiError');
const logger = require('../utils/logger');
const config = require('../config/environment');
const { flattenZodError } = require('./validate');

function normalize(error) {
  if (error instanceof ApiError) return error;

  if (error instanceof ZodError) {
    return ApiError.badRequest('Request validation failed.', flattenZodError(error));
  }

  // Malformed JSON bodies surface as SyntaxError from body-parser.
  if (error instanceof SyntaxError && 'body' in error) {
    return ApiError.badRequest('The request body is not valid JSON.');
  }

  // Known PostgreSQL error codes mapped to safe client responses.
  if (error?.code === '23505') {
    return ApiError.conflict('A record with these values already exists.');
  }
  if (error?.code === '23503') {
    return ApiError.badRequest('A referenced record does not exist.');
  }
  if (error?.code === '22P02') {
    return ApiError.badRequest('An identifier or value has an invalid format.');
  }

  return new ApiError('An unexpected error occurred.', { statusCode: 500, code: 'INTERNAL_ERROR' });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(error, req, res, next) {
  const normalized = normalize(error);

  if (normalized.statusCode >= 500) {
    logger.error('Unhandled request error', {
      method: req.method,
      path: req.originalUrl,
      message: error?.message,
      stack: config.isProduction ? undefined : error?.stack,
    });
  } else {
    logger.debug('Request rejected', {
      method: req.method,
      path: req.originalUrl,
      code: normalized.code,
      message: normalized.message,
    });
  }

  const body = {
    error: {
      code: normalized.code,
      message: normalized.message,
    },
  };
  if (normalized.details) body.error.details = normalized.details;

  res.status(normalized.statusCode).json(body);
}

module.exports = errorHandler;
