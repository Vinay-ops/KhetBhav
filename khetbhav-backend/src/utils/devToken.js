// Local development token helpers.
//
// This is the "clearly isolated local testing strategy" required when Firebase
// credentials are unavailable. Tokens are HMAC-signed with a local-only secret
// and the issuing endpoint is never mounted when NODE_ENV=production, so this
// path cannot be enabled in a production deployment.

const { createHmac, timingSafeEqual } = require('crypto');

const MAX_AGE_SECONDS = 60 * 60 * 12;

function base64url(input) {
  return Buffer.from(input).toString('base64url');
}

function sign(payload, secret) {
  const body = base64url(JSON.stringify({ ...payload, iat: Math.floor(Date.now() / 1000) }));
  const signature = createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${signature}`;
}

function verify(token, secret, { maxAgeSeconds = MAX_AGE_SECONDS } = {}) {
  const parts = String(token || '').split('.');
  if (parts.length !== 2) return null;
  const [body, signature] = parts;

  const expected = createHmac('sha256', secret).update(body).digest('base64url');
  const provided = Buffer.from(signature);
  const valid = Buffer.from(expected);
  if (provided.length !== valid.length || !timingSafeEqual(provided, valid)) return null;

  let payload;
  try {
    payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
  if (payload?.iat && Date.now() / 1000 - payload.iat > maxAgeSeconds) return null;
  return payload;
}

module.exports = { sign, verify, MAX_AGE_SECONDS };
