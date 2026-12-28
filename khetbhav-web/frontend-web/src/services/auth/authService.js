// Authentication service (Firebase).
//
// The Firebase client SDK signs the user in and the resulting ID token is
// handed to the API client through `setAuthTokenProvider(getIdToken)`, so every
// API request carries a fresh `Authorization: Bearer <idToken>` header. The
// backend verifies that ID token.
//
// The module is a no-op when the app runs on the in-browser mock provider
// (unit tests) or when Firebase is not configured: no SDK calls are made and no
// credentials are ever fabricated locally.

import { FIREBASE_ENABLED, useMockProvider } from '../../config/env';
import { setAuthTokenProvider } from '../api/apiClient';
import { firebaseAuth } from './firebaseClient';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';

/** Maps Firebase error codes to i18n keys under `auth.errors.*`. */
const ERROR_KEY_BY_CODE = {
  'auth/invalid-credential': 'auth.errors.invalidCredentials',
  'auth/wrong-password': 'auth.errors.invalidCredentials',
  'auth/user-not-found': 'auth.errors.userNotFound',
  'auth/invalid-email': 'auth.errors.invalidEmail',
  'auth/email-already-in-use': 'auth.errors.emailInUse',
  'auth/weak-password': 'auth.errors.weakPassword',
  'auth/too-many-requests': 'auth.errors.tooManyRequests',
  'auth/network-request-failed': 'auth.errors.network',
  'auth/operation-not-allowed': 'auth.errors.operationNotAllowed',
  'auth/configuration-not-found': 'auth.errors.notConfigured',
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

/** Resolve a friendly i18n key for a Firebase error. */
export function resolveAuthErrorKey(error) {
  return ERROR_KEY_BY_CODE[error?.code] || 'auth.errors.generic';
}

function wrapAuthError(error) {
  return new AuthError(resolveAuthErrorKey(error), { code: error?.code, cause: error });
}

/** True only when Firebase Auth is configured AND active (never in mock mode). */
export const AUTH_CONFIGURED = !useMockProvider && Boolean(FIREBASE_ENABLED && firebaseAuth);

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

  // Every API request pulls a fresh ID token from the current user.
  setAuthTokenProvider(getIdToken);

  onAuthStateChanged(firebaseAuth, (user) => {
    currentUser = user;
    hasResolved = true;
    emit();
    if (readyResolve) {
      readyResolve(user);
      readyResolve = null;
    }
  });

  return readyPromise;
}

/**
 * Resolve once the first Firebase auth-state callback fires (or immediately
 * with `null` when Firebase is disabled / the mock provider is active).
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

/** Current Firebase ID token (force-refreshed when requested), or null. */
export async function getIdToken(forceRefresh = false) {
  if (!AUTH_CONFIGURED || !currentUser) return null;
  try {
    return await currentUser.getIdToken(forceRefresh);
  } catch {
    return null;
  }
}

export async function signInWithEmail(email, password) {
  if (!AUTH_CONFIGURED) throw new AuthError('auth.errors.notConfigured');
  try {
    const credential = await signInWithEmailAndPassword(firebaseAuth, email, password);
    return credential.user;
  } catch (error) {
    throw wrapAuthError(error);
  }
}

export async function signUpWithEmail(email, password) {
  if (!AUTH_CONFIGURED) throw new AuthError('auth.errors.notConfigured');
  try {
    const credential = await createUserWithEmailAndPassword(firebaseAuth, email, password);
    return credential.user;
  } catch (error) {
    throw wrapAuthError(error);
  }
}

export async function signOutUser() {
  if (!AUTH_CONFIGURED) return;
  await signOut(firebaseAuth);
}

export default bootstrapAuth;
