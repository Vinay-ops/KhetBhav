// Wraps async route handlers so rejected promises reach the error middleware.
// (Express 5 forwards async rejections automatically, but wrapping keeps the
// behaviour explicit and consistent for every handler.)

function asyncHandler(handler) {
  return function wrapped(req, res, next) {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

module.exports = asyncHandler;
