// Centralised HTTP client.
//
// Responsibilities:
//  - single base-URL configuration (from env, never hardcoded),
//  - JSON request/response handling,
//  - normalised error handling (ApiError),
//  - auth token injection through a replaceable provider.
//
// When the Express backend is ready, set VITE_DATA_PROVIDER=http and point
// VITE_API_BASE_URL at it — the service layer will use this client as-is.

import { API_BASE_URL, API_TIMEOUT_MS, AUTH_TOKEN_STORAGE_KEY } from '../../config/env';
import { storageAdapter } from '../storage/storageAdapter';
import { ApiError } from './ApiError';
import { refreshAuthToken } from '../auth/authService';

// --- Auth token injection interface -----------------------------------------
let tokenProvider = () => storageAdapter.get(AUTH_TOKEN_STORAGE_KEY, null);

/** Replace how the client obtains the backend-issued auth token. */
export function setAuthTokenProvider(provider) {
  tokenProvider = typeof provider === 'function' ? provider : () => null;
}

export function setAuthToken(token) {
  storageAdapter.set(AUTH_TOKEN_STORAGE_KEY, token);
}

export function getAuthToken() {
  return tokenProvider();
}

export function clearAuthToken() {
  storageAdapter.remove(AUTH_TOKEN_STORAGE_KEY);
}

// --- Core request ------------------------------------------------------------
// Perform a single HTTP attempt. The token provider may be synchronous or
// asynchronous; `forceRefreshToken` asks the auth service to exchange the stored
// refresh token for a fresh access token first.
async function sendRequest(path, options = {}, forceRefreshToken = false) {
  const {
    method = 'GET',
    body,
    headers = {},
    timeout = API_TIMEOUT_MS,
    signal: externalSignal,
  } = options;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);

  try {
    if (forceRefreshToken) {
      await refreshAuthToken();
    }
    const token = await tokenProvider?.(forceRefreshToken);

    const response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: externalSignal || controller.signal,
    });

    const contentType = response.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');
    const payload = isJson ? await response.json() : await response.text();

    if (!response.ok) {
      throw new ApiError(
        (isJson && payload?.message) || `Request failed with status ${response.status}`,
        { status: response.status, code: 'HTTP_ERROR', details: payload }
      );
    }

    return payload;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error.name === 'AbortError') {
      throw new ApiError('The request timed out. Please try again.', { code: 'TIMEOUT' });
    }
    throw new ApiError(error.message || 'Network request failed.', {
      code: 'NETWORK_ERROR',
      cause: error,
    });
  } finally {
    clearTimeout(timer);
  }
}

async function request(path, options = {}) {
  if (!API_BASE_URL) {
    throw new ApiError('API base URL is not configured (VITE_API_BASE_URL).', {
      code: 'NO_BASE_URL',
    });
  }

  try {
    return await sendRequest(path, options, false);
  } catch (error) {
    // A 401 usually means the ID token expired between requests: force a token
    // refresh and retry the request exactly once.
    const isUnauthorized =
      error instanceof ApiError && error.code === 'HTTP_ERROR' && error.status === 401;
    if (!isUnauthorized || options.skipAuthRetry) throw error;
    return sendRequest(path, options, true);
  }
}

export const apiClient = {
  request,
  get: (path, options) => request(path, { ...options, method: 'GET' }),
  post: (path, body, options) => request(path, { ...options, method: 'POST', body }),
  put: (path, body, options) => request(path, { ...options, method: 'PUT', body }),
  patch: (path, body, options) => request(path, { ...options, method: 'PATCH', body }),
  delete: (path, options) => request(path, { ...options, method: 'DELETE' }),
};

export default apiClient;
