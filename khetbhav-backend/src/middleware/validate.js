// Request validation middleware.
//
// Parses a Zod schema against a request segment and replaces that segment with
// the parsed (and coerced) value. Validation failures become a 400 with a
// field-keyed `details` object so clients can map errors back to inputs.

const ApiError = require('../utils/ApiError');

function flattenZodError(error) {
  const details = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.') || '_';
    if (!details[key]) details[key] = issue.message;
  }
  return details;
}

function validate(schema, source = 'body') {
  return function validationMiddleware(req, res, next) {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      return next(ApiError.badRequest('Request validation failed.', flattenZodError(result.error)));
    }
    if (source === 'body') {
      req.body = result.data;
    } else {
      // Express 5 exposes `query` (and, in some versions, `params`) through a
      // prototype getter; redefine as an own property so handlers read the
      // parsed values transparently.
      Object.defineProperty(req, source, {
        value: result.data,
        writable: true,
        configurable: true,
        enumerable: true,
      });
    }
    return next();
  };
}

module.exports = { validate, flattenZodError };
