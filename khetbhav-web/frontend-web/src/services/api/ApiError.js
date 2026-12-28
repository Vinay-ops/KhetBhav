// Normalised error type thrown by the API client so callers can branch on
// `code` / `status` without inspecting raw fetch responses.

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'UNKNOWN', details = null, cause = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.cause = cause;
  }

  get isNetworkError() {
    return this.code === 'NETWORK_ERROR' || this.code === 'TIMEOUT';
  }
}

export default ApiError;
