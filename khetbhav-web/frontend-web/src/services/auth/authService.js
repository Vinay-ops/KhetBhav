// Authentication bootstrap.
//
// In production the Firebase client SDK signs the farmer in and the resulting
// ID token is handed to the API client through `setAuthToken()`. Firebase is
// not configured for the web app yet, so for LOCAL DEVELOPMENT this module
// obtains a short-lived token from the backend's development-only endpoint
// (`POST /auth/dev-token`). That endpoint is unreachable in production and is
// disabled unless the backend explicitly opts in with ALLOW_DEV_AUTH=true.
//
// This module is a no-op when:
//  - the app is using the in-browser mock provider, or
//  - Firebase Authentication is enabled (the real token is used instead), or
//  - a token is already present in storage.
//
// It never fabricates a token locally: it either receives one from the backend
// or leaves the client unauthenticated. The backend refuses to issue a token
// without a subject, so we send a stable, browser-local identity that is
// persisted once and reused, keeping the same local user across reloads.

import { FIREBASE_ENABLED, useMockProvider } from '../../config/env';
import { storageAdapter } from '../storage/storageAdapter';
import { apiClient, setAuthToken, getAuthToken, clearAuthToken } from '../api/apiClient';

// Dev tokens are short-lived (12h). Refresh slightly before expiry so a stale
// token left in storage after a long break does not cause a wave of 401s.
const TOKEN_MAX_AGE_SECONDS = 60 * 60 * 12;
const TOKEN_REFRESH_MARGIN_SECONDS = 5 * 60;

/**
 * Best-effort freshness check for the locally issued dev token. Non-decodable
 * (e.g. real Firebase) tokens are treated as fresh and left untouched.
 */
function isDevTokenFresh(token) {
  try {
    const payload = JSON.parse(atob(String(token).split('.')[0]));
    if (!payload?.iat) return true;
    const ageSeconds = Date.now() / 1000 - payload.iat;
    return ageSeconds < TOKEN_MAX_AGE_SECONDS - TOKEN_REFRESH_MARGIN_SECONDS;
  } catch {
    return true;
  }
}

/** Storage key for the persisted local development identity. */
const DEV_IDENTITY_KEY = 'auth:dev-identity';

/**
 * Resolve (and persist once) the local development identity used to request a
 * development token. Ephemeral per browser profile, never sent in production.
 */
function resolveDevIdentity() {
  const existing = storageAdapter.get(DEV_IDENTITY_KEY, null);
  if (existing?.uid) return existing;

  const suffix = Math.random().toString(36).slice(2, 10);
  const identity = {
    uid: `local-dev-${suffix}`,
    email: `local-dev+${suffix}@khetbhav.local`,
    name: 'Local Developer',
  };
  storageAdapter.set(DEV_IDENTITY_KEY, identity);
  return identity;
}

/**
 * Ensure the API client has a usable auth token.
 * @returns {Promise<string|null>} the resolved token, or null when unavailable.
 */
export async function bootstrapAuth() {
  if (useMockProvider || FIREBASE_ENABLED) return null;

  const existing = getAuthToken();
  if (existing && isDevTokenFresh(existing)) return existing;
  if (existing) clearAuthToken();

  try {
    const result = await apiClient.post('/auth/dev-token', resolveDevIdentity());
    if (result?.token) {
      setAuthToken(result.token);
      return result.token;
    }
    return null;
  } catch {
    // No backend / dev auth disabled: leave the client unauthenticated so the
    // UI can surface its normal loading / unavailable states.
    return null;
  }
}

export default bootstrapAuth;
