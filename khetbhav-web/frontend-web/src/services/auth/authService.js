// Authentication service (backend-proxied Firebase auth).
//
// The backend owns ALL Firebase configuration. The browser only ever calls the
// Express API (VITE_API_BASE_URL) - never Firebase directly. The returned `idToken` is a
// real Firebase ID token that the backend's `authenticate` middleware verifies,
// so there is no second verification round-trip.
//
// Tokens are persisted in the browser via the storage adapter; the API client
// reads the ID token from here through the configured token provider.

import { API_BASE_URL, useMockProvider } from '../../config/env';
import { apiClient, setAuthToken, clearAuthToken, getAuthToken } from '../api/apiClient';
import { storageAdapter } from '../storage/storageAdapter';

const REFRESH_TOKEN_KEY = 'auth:refreshToken';

/**
 * Backend error code → i18n key under `auth.errors.*`.
 * The backend maps Firebase codes to stable ApiError.code values; we surface them
 * through the same friendly messages the UI already translates.
 */
const ERROR_KEY_BY_CODE = {
  INVALID_CREDENTIALS: 'auth.errors.invalidCredentials',
  USER_DISABLED: 'auth.errors.userDisabled',
  EMAIL_IN_USE: 'auth.errors.emailInUse',
  WEAK_PASSWORD: 'auth.errors.weakPassword',
  TOO_MANY_REQUESTS: 'auth.errors.tooManyRequests',
  OPERATION_NOT_ALLOWED: 'auth.errors.operationNotAllowed',
};

/** Error thrown by the auth service; `messageKey` is an i18n translation key. */
export class AuthError extends Error {
  constructor(messageKey, options = {}) {
    super(messageKey);
    this.name = 'AuthError';
    this.messageKey = messageKey;
    this.code = options.code || null;
    this.cause = options.cause;
  }
}

/** Resolve a friendly i18n key for a backend auth error. */
export function resolveAuthErrorKey(error) {
  const code = error?.code || error?.details?.code;
  return ERROR_KEY_BY_CODE[code] || 'auth.errors.generic';
}

function wrapAuthError(error) {
  return new AuthError(resolveAuthErrorKey(error), {
    code: error?.code,
    cause: error,
  });
}

/**
 * Auth is considered configured whenever the HTTP provider is active (i.e. not the
 * in-browser mock used by unit tests). There are no Firebase credentials in the
 * browser bundle at all.
 */
export const AUTH_CONFIGURED = !useMockProvider && Boolean(API_BASE_URL);

let currentUser = null;
let hasResolved = false;
let readyResolve = null;
let readyPromise = null;
const listeners = new Set();

function emit() {
  for (const listener of listeners) {
    try {
      listener(currentUser);
    } catch {
      // A misbehaving listener must not break the auth subscription.
    }
  }
}

function getStoredRefreshToken() {
  return storageAdapter.get(REFRESH_TOKEN_KEY, null);
}

function setStoredRefreshToken(token) {
  if (token) storageAdapter.set(REFRESH_TOKEN_KEY, token);
  else storageAdapter.remove(REFRESH_TOKEN_KEY);
}

function init() {
  if (readyPromise) return readyPromise;

  readyPromise = new Promise((resolve) => {
    readyResolve = resolve;
  });

  if (!AUTH_CONFIGURED) {
    hasResolved = true;
    emit();
    readyResolve(currentUser);
    readyResolve = null;
    return readyPromise;
  }

  // On load, if we have a refresh token, try to obtain a fresh ID token. If the
  // refresh fails (expired/invalid), clear everything and treat as signed out.
  const refreshToken = getStoredRefreshToken();
  if (refreshToken) {
    refreshSession().then((user) => {
      currentUser = user;
      hasResolved = true;
      emit();
      if (readyResolve) {
        readyResolve(user);
        readyResolve = null;
      }
    });
  } else {
    hasResolved = true;
    emit();
    if (readyResolve) {
      readyResolve(null);
      readyResolve = null;
    }
  }

  return readyPromise;
}

/**
 * Resolve once the initial auth state is known (signed-in user or null).
 * @returns {Promise<object|null>}
 */
export function bootstrapAuth() {
  return init();
}

/**
 * Subscribe to auth-state changes. Fires immediately with the current value
 * when the state is already known, and returns an unsubscribe function.
 */
export function onAuthChanged(callback) {
  if (typeof callback !== 'function') return () => {};
  listeners.add(callback);
  if (hasResolved) callback(currentUser);
  return () => listeners.delete(callback);
}

/** Current ID token (force-refreshed when requested), or null. */
export async function getIdToken(forceRefresh = false) {
  if (!AUTH_CONFIGURED) return null;
  if (forceRefresh) {
    try {
      await refreshSession();
    } catch {
      return null;
    }
  }
  return getAuthToken() || null;
}

/**
 * Exchange the stored refresh token for a fresh ID token. Updates both locally
 * persisted tokens and returns the resolved user object.
 */
async function refreshSession() {
  const refreshToken = getStoredRefreshToken();
  if (!refreshToken) {
    throw new AuthError('auth.errors.notConfigured');
  }
  const payload = await apiClient.post('/auth/refresh', { refreshToken });
  applyAuthResult(payload);
  currentUser = buildUser(payload);
  hasResolved = true;
  emit();
  return currentUser;
}

/**
 * Public refresh entry point used by the API client's 401-retry path.
 * If the refresh token is invalid/expired, local tokens are cleared so the UI
 * can return to the sign-in screen.
 * @returns {Promise<string|null>} the fresh ID token, or null on failure.
 */
export async function refreshAuthToken() {
  try {
    await refreshSession();
    return getAuthToken() || null;
  } catch {
    clearAuthToken();
    setStoredRefreshToken(null);
    currentUser = null;
    hasResolved = true;
    emit();
    return null;
  }
}

/** Persist tokens locally and wire the API client to use the new ID token. */
function applyAuthResult(payload) {
  if (payload?.token) setAuthToken(payload.token);
  else clearAuthToken();
  setStoredRefreshToken(payload?.refreshToken || null);
}

function buildUser(payload) {
  if (!payload) return null;
  return {
    uid: payload.localId,
    email: payload.email || null,
    provider: payload.provider || 'firebase',
  };
}

export async function signInWithEmail(email, password) {
  if (!AUTH_CONFIGURED) throw new AuthError('auth.errors.notConfigured');
  try {
    const payload = await apiClient.post('/auth/login', { email, password });
    applyAuthResult(payload);
    currentUser = buildUser(payload);
    hasResolved = true;
    emit();
    return currentUser;
  } catch (error) {
    throw wrapAuthError(error);
  }
}

export async function signUpWithEmail(email, password) {
  if (!AUTH_CONFIGURED) throw new AuthError('auth.errors.notConfigured');
  try {
    const payload = await apiClient.post('/auth/register', { email, password });
    applyAuthResult(payload);
    currentUser = buildUser(payload);
    hasResolved = true;
    emit();
    return currentUser;
  } catch (error) {
    throw wrapAuthError(error);
  }
}

export async function resetPassword(email) {
  if (!AUTH_CONFIGURED) throw new AuthError('auth.errors.notConfigured');
  return apiClient.post('/auth/reset-password', { email });
}

export async function signOutUser() {
  if (!AUTH_CONFIGURED) return;
  clearAuthToken();
  setStoredRefreshToken(null);
  currentUser = null;
  hasResolved = true;
  emit();
}

export default bootstrapAuth;
