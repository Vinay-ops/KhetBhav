// Firebase Admin SDK boundary (server-side only).
//
// The Admin SDK is what makes the Express API the source of truth for identity:
// the React client sends a Firebase ID token and this module verifies it.
// Credentials are read from the environment and are NEVER sent to the browser.
//
// When credentials are absent the SDK is not initialised; the auth middleware
// then refuses Firebase-mode requests instead of silently trusting callers.

const admin = require('firebase-admin');
const config = require('./environment');

let app = null;

function isConfigured() {
  return config.auth.firebase.configured;
}

function getApp() {
  if (app) return app;
  if (!isConfigured()) return null;

  app = admin.initializeApp({
    credential: admin.credential.cert({
      projectId: config.auth.firebase.projectId,
      clientEmail: config.auth.firebase.clientEmail,
      privateKey: config.auth.firebase.privateKey,
    }),
  });

  return app;
}

/**
 * Verify a Firebase ID token. `true` enables revocation checking so that
 * disabled/deleted users are rejected.
 */
async function verifyIdToken(idToken) {
  if (!isConfigured()) {
    const error = new Error('Firebase Admin SDK is not configured.');
    error.code = 'firebase/not-configured';
    throw error;
  }
  getApp();
  return admin.auth().verifyIdToken(idToken, true);
}

module.exports = { getApp, verifyIdToken, isConfigured };
