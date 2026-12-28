// Firebase ID token verification using Google's public signing keys.

const config = require('./environment');

const JWKS_URL = new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com');
let remoteJwks;

function isConfigured() {
  return config.auth.firebase.configured;
}

/**
 * Verify a Firebase ID token against Firebase's public signing keys and project.
 */
async function verifyIdToken(idToken) {
  if (!isConfigured()) {
    const error = new Error('Firebase token verification is not configured.');
    error.code = 'firebase/not-configured';
    throw error;
  }

  const { createRemoteJWKSet, jwtVerify } = await import('jose');
  remoteJwks ||= createRemoteJWKSet(JWKS_URL);
  const { payload } = await jwtVerify(idToken, remoteJwks, {
    algorithms: ['RS256'],
    audience: config.auth.firebase.projectId,
    issuer: `https://securetoken.google.com/${config.auth.firebase.projectId}`,
  });

  return {
    ...payload,
    uid: payload.sub,
  };
}

module.exports = { verifyIdToken, isConfigured };
