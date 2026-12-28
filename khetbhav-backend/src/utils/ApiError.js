// Operational error type used across the API.
//
// Only errors flagged `isOperational` expose their message to clients; any
// other (unexpected) error is reported generically so stack traces and
// database internals never leak.

class ApiError extends Error {
  constructor(message, { statusCode = 500, code = 'INTERNAL_ERROR', details = null, cause } = {}) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;
    if (cause) this.cause = cause;
    Error.captureStackTrace?.(this, ApiError);
  }

  static badRequest(message, details) {
    return new ApiError(message, { statusCode: 400, code: 'BAD_REQUEST', details });
  }

  static unauthorized(message = 'Authentication is required.', details) {
    return new ApiError(message, { statusCode: 401, code: 'UNAUTHORIZED', details });
  }

  static forbidden(message = 'You do not have access to this resource.', details) {
    return new ApiError(message, { statusCode: 403, code: 'FORBIDDEN', details });
  }

  static notFound(message = 'Resource not found.', details) {
    return new ApiError(message, { statusCode: 404, code: 'NOT_FOUND', details });
  }

  static conflict(message, details) {
    return new ApiError(message, { statusCode: 409, code: 'CONFLICT', details });
  }

  static unprocessable(message, details) {
    return new ApiError(message, { statusCode: 422, code: 'UNPROCESSABLE_ENTITY', details });
  }
}

module.exports = ApiError;
