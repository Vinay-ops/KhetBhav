// Consistent response helpers.
//
// Resource endpoints return bare payloads (arrays / objects) so the existing
// React service layer can consume them without an extra unwrapping step.
// Pagination metadata travels in headers. Errors use a single envelope shape:
//   { "error": { "code": "...", "message": "...", "details": ... } }

function sendData(res, data, statusCode = 200) {
  return res.status(statusCode).json(data);
}

function sendCreated(res, data) {
  return res.status(201).json(data);
}

function sendSuccess(res, message = 'OK') {
  return res.status(200).json({ success: true, message });
}

/** Attach pagination metadata to response headers (body stays a bare array). */
function setPaginationHeaders(res, { total, page, pageSize }) {
  res.set('X-Total-Count', String(total));
  res.set('X-Page', String(page));
  res.set('X-Page-Size', String(pageSize));
}

module.exports = { sendData, sendCreated, sendSuccess, setPaginationHeaders };
