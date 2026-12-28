// Authentication middleware - the single source of truth for request identity.
//
// The verified token identity (never a body/query parameter) determines which
// user's data a request may touch. `req.user` is the provisioned user row and
// `req.auth` carries the raw verified claims.

const config = require('../config/environment');
const firebase = require('../config/firebase');
const ApiError = require('../utils/ApiError');
const devToken = require('../utils/devToken');
const usersService = require('../services/usersService');

function extractBearer(req) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (!token || String(scheme).toLowerCase() !== 'bearer') return null;
  return token.trim();
}

async function verifyFirebaseToken(token) {
  try {
    const decoded = await firebase.verifyIdToken(token);
    const uid = decoded.uid || decoded.sub;
    if (!uid) {
      throw ApiError.unauthorized('The authentication token is invalid.', { provider: 'firebase' });
    }
    return {
      provider: 'firebase',
      subject: uid,
      firebaseUid: uid,
      email: decoded.email || null,
      name: decoded.name || null,
    };
  } catch (error) {
    const code = error?.code || '';
    if (code === 'auth/user-disabled') {
      throw ApiError.forbidden('This account has been disabled.', { provider: 'firebase' });
    }
    if (code === 'auth/id-token-expired') {
      throw ApiError.unauthorized('The authentication token has expired.', { provider: 'firebase' });
    }
    if (code === 'firebase/not-configured') {
      throw ApiError.unauthorized('Authentication is not configured on the server.', {
        provider: 'firebase',
      });
    }
    throw ApiError.unauthorized('The authentication token is invalid.', { provider: 'firebase' });
  }
}

function verifyDevToken(token) {
  const payload = devToken.verify(token, config.auth.devSecret);
  if (!payload?.sub) {
    throw ApiError.unauthorized('The development token is invalid or expired.', { provider: 'dev' });
  }
  return {
    provider: 'dev',
    subject: payload.sub,
    firebaseUid: payload.sub,
    email: payload.email || null,
    name: payload.name || null,
  };
}

async function authenticate(req, res, next) {
  try {
    const token = extractBearer(req);
    if (!token) {
      throw ApiError.unauthorized('A bearer token is required for this request.');
    }

    const identity =
      config.auth.mode === 'firebase'
        ? await verifyFirebaseToken(token)
        : verifyDevToken(token);

    const user = await usersService.provisionUser(identity);
    if (user.disabled) {
      throw ApiError.forbidden('This account has been disabled.');
    }

    req.user = user;
    req.auth = identity;
    next();
  } catch (error) {
    next(error);
  }
}

module.exports = { authenticate, extractBearer };
