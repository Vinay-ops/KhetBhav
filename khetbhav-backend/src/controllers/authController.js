// Development authentication helper.
//
// Issues a short-lived HMAC-signed token that stands in for a Firebase ID token
// so the API can be exercised locally without Firebase credentials. This route
// is registered ONLY when the server is not in production and dev auth is
// explicitly enabled (see routes/index.js). It must never be mounted in
// production - the environment validator also refuses to boot that way.

const crypto = require('crypto');
const devToken = require('../utils/devToken');
const config = require('../config/environment');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { sendCreated, sendData, sendSuccess } = require('../utils/http');
const firebaseAuthService = require('../services/firebaseAuthService');

const signUp = asyncHandler(async (req, res) => {
  const result = await firebaseAuthService.signUp(req.body?.email, req.body?.password);
  return sendCreated(res, result);
});

const signIn = asyncHandler(async (req, res) => {
  const result = await firebaseAuthService.signIn(req.body?.email, req.body?.password);
  return sendData(res, result);
});

const refresh = asyncHandler(async (req, res) => {
  const result = await firebaseAuthService.refresh(req.body?.refreshToken);
  return sendData(res, result);
});

const resetPassword = asyncHandler(async (req, res) => {
  await firebaseAuthService.resetPassword(req.body?.email);
  return sendSuccess(res, 'If that email is registered, a reset link will be sent.');
});

const issueToken = asyncHandler(async (req, res) => {
  const { uid, email, name } = req.body || {};
  const subject = String(uid || email || '').trim();
  if (!subject) {
    throw ApiError.badRequest('A `uid` or `email` is required to issue a development token.', { field: 'uid' });
  }

  // A stable, opaque subject keeps the same local user across requests.
  const stableUid = uid
    ? `dev-${uid}`
    : `dev-${crypto.createHash('sha256').update(String(email)).digest('hex').slice(0, 16)}`;

  const token = devToken.sign(
    { sub: stableUid, email: email || null, name: name || null },
    config.auth.devSecret,
  );

  return sendData(res, {
    token,
    tokenType: 'Bearer',
    expiresInSeconds: devToken.MAX_AGE_SECONDS,
    provider: 'dev',
    warning: 'Development token - valid for local testing only.',
  });
});

module.exports = { signUp, signIn, refresh, resetPassword, issueToken };
