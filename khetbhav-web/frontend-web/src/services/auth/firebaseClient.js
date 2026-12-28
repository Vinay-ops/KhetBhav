// Firebase client bootstrap.
//
// The Firebase app and Auth instance are created ONLY when the web config is
// complete (see FIREBASE_ENABLED in src/config/env.js). When the VITE_FIREBASE_*
// variables are missing this module exports `null` so the rest of the auth
// stack can fall back to its "not configured" state without any network calls.

import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { FIREBASE_CONFIG, FIREBASE_ENABLED } from '../../config/env';

let auth = null;

if (FIREBASE_ENABLED) {
  try {
    const app = getApps().length ? getApp() : initializeApp(FIREBASE_CONFIG);
    auth = getAuth(app);
  } catch {
    // Misconfiguration should never crash the app — surface "not configured".
    auth = null;
  }
}

/** Firebase Auth instance, or null when Firebase is not configured. */
export const firebaseAuth = auth;

export default firebaseAuth;
