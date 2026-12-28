// Firebase identity boundary (server-side only).
//
// The React client authenticates with the Firebase JS SDK and sends a Firebase
// ID token with every API request; this module is what verifies that token, so
// the Express API - never the client - is the source of truth for identity.
// Credentials are read from the environment and are NEVER sent to the browser.
//
// Two verification implementations are provided because the two runtimes have
// different capabilities:
//
//   * Node (local dev, Jest, any long-running server): the official
//     `firebase-admin` SDK. Supports full revocation checking.
//   * Cloudflare Workers: `jose` against Firebase's published JWKS. The Admin
//     SDK is not a first-class Workers dependency (it warns about the
//     unsupported environment and pulls in Node-only modules), whereas `jose`
//     is built on the standard WebCrypto/fetch primitives Workers provide.
//
// Both paths return the same decoded identity (`uid`, `email`, `name`, ...).
// When credentials are absent, verification is refused rather than silently
// trusting callers.

const config = require('./environment');

const isWorkers = config.runtime === 'workers';

const SECURE_TOKEN_JWKS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

let admin = null;
let adminApp = null;
let jwks = null;

function isConfigured() {
  return config.auth.firebase.configured;
}

// --- Node runtime: firebase-admin -------------------------------------------
function loadAdmin() {
  if (admin) return admin;
  // Required lazily so the Admin SDK is never evaluated inside a Worker.
  admin = require('firebase-admin');
  return admin;
}

function getApp() {
  if (!isConfigured()) return null;
  const sdk = loadAdmin();
  if (adminApp) return adminApp;

  adminApp = sdk.initializeApp({
    credential: sdk.credential.cert({
      projectId: config.auth.firebase.projectId,
      clientEmail: config.auth.firebase.clientEmail,
      privateKey: config.auth.firebase.privateKey,
    }),
  });

  return adminApp;
}

async function verifyWithAdmin(idToken) {
  getApp();
  return loadAdmin().auth().verifyIdToken(idToken, true);
}

// --- Cloudflare Workers runtime: jose JWKS ----------------------------------
async function verifyWithJose(idToken) {
  const { createRemoteJWKSet, jwtVerify } = await import('jose');

  if (!jwks) {
    jwks = createRemoteJWKSet(new URL(SECURE_TOKEN_JWKS_URL));
  }

  const { payload } = await jwtVerify(idToken, jwks, {
    issuer: `https://securetoken.google.com/${config.auth.firebase.projectId}`,
    audience: config.auth.firebase.projectId,
  });

  // Match the firebase-admin DecodedIdToken shape the rest of the app expects.
  const uid = payload.user_id || payload.sub;
  if (!uid) {
    const error = new Error('Firebase token is missing a subject.');
    error.code = 'auth/argument-error';
    throw error;
  }

  return { ...payload, uid };
}

/**
 * Verify a Firebase ID token.
 *
 * On Node the Admin SDK is used with revocation checking enabled so that
 * disabled/deleted users are rejected. On Workers, `jose` verifies the token
 * signature, issuer, audience and expiry against Firebase's public JWKS.
 */
async function verifyIdToken(idToken) {
  if (!isConfigured()) {
    const error = new Error('Firebase Admin SDK is not configured.');
    error.code = 'firebase/not-configured';
    throw error;
  }

  if (isWorkers) {
    try {
      return await verifyWithJose(idToken);
    } catch (error) {
      // Normalise jose errors to the firebase-admin codes the auth middleware
      // already maps to friendly HTTP responses.
      if (error?.code === 'ERR_JWT_EXPIRED') {
        const expired = new Error('The Firebase ID token has expired.');
        expired.code = 'auth/id-token-expired';
        throw expired;
      }
      throw error;
    }
  }

  return verifyWithAdmin(idToken);
}

module.exports = { getApp, verifyIdToken, isConfigured };
