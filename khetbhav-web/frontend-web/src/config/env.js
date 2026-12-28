// Centralized, environment-based configuration.
// Values come from Vite env variables (see .env.example). Never hardcode
// API URLs or secrets in components — import them from here instead.

const env = (typeof import.meta !== 'undefined' && import.meta.env) || {};

/** Base URL for the KhetBhav backend API (empty string = same-origin proxy). */
export const API_BASE_URL = String(env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

/** Default request timeout in milliseconds. */
export const API_TIMEOUT_MS = Number(env.VITE_API_TIMEOUT_MS || 15000);

/**
 * Which data provider backs the service layer.
 * - 'http' (default): real HTTP client that talks to `API_BASE_URL`.
 * - 'mock': in-browser development provider persisted to localStorage.
 *
 * The running application talks to the Express API by default; the mock
 * provider is reserved for unit tests (see vite.config.js test.env).
 */
export const DATA_PROVIDER = env.VITE_DATA_PROVIDER || 'http';

export const APP_NAME = 'KhetBhav';

/** Namespace used to isolate everything we persist in the browser. */
export const STORAGE_NAMESPACE = env.VITE_STORAGE_NAMESPACE || 'khetbhav';

/** Key under which the auth token is stored (used by the API client). */
export const AUTH_TOKEN_STORAGE_KEY = 'khetbhav:auth:token';

/**
 * Firebase web configuration. These values are public (safe to expose in the
 * browser) and come from the Firebase console project settings.
 */
export const FIREBASE_CONFIG = {
  apiKey: env.VITE_FIREBASE_API_KEY || '',
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: env.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: env.VITE_FIREBASE_APP_ID || '',
};

/**
 * Firebase Authentication is considered enabled only when every required
 * config field is present. When they are missing the app surfaces a clear
 * "authentication not configured" state instead of inventing credentials.
 */
const REQUIRED_FIREBASE_FIELDS = ['apiKey', 'authDomain', 'projectId', 'appId'];
export const FIREBASE_ENABLED = REQUIRED_FIREBASE_FIELDS.every((field) =>
  Boolean(FIREBASE_CONFIG[field])
);

/** Supabase is plan-only for now. Keep the switch off until wired. */
export const SUPABASE_ENABLED = env.VITE_SUPABASE_ENABLED === 'true';

/** True when the app should talk to the local development data provider. */
export const useMockProvider = DATA_PROVIDER !== 'http';

/** Common simulated latency (ms) so loading states are exercised in dev. */
export const MOCK_LATENCY_MS = Number(env.VITE_MOCK_LATENCY_MS || 180);
