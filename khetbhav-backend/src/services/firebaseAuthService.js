// Server-side Firebase Authentication REST client.

const config = require('../config/environment');
const ApiError = require('../utils/ApiError');

const IDENTITY_TOOLKIT_URL = 'https://identitytoolkit.googleapis.com/v1';
const SECURE_TOKEN_URL = 'https://securetoken.googleapis.com/v1';

const FIREBASE_ERRORS = {
  EMAIL_EXISTS: { statusCode: 409, code: 'EMAIL_IN_USE', message: 'An account already exists for this email.' },
  INVALID_EMAIL: { statusCode: 400, code: 'INVALID_EMAIL', message: 'Enter a valid email address.' },
  WEAK_PASSWORD: { statusCode: 400, code: 'WEAK_PASSWORD', message: 'Choose a stronger password.' },
  INVALID_LOGIN_CREDENTIALS: { statusCode: 401, code: 'INVALID_CREDENTIALS', message: 'Email or password is incorrect.' },
  EMAIL_NOT_FOUND: { statusCode: 401, code: 'INVALID_CREDENTIALS', message: 'Email or password is incorrect.' },
  INVALID_PASSWORD: { statusCode: 401, code: 'INVALID_CREDENTIALS', message: 'Email or password is incorrect.' },
  USER_DISABLED: { statusCode: 403, code: 'USER_DISABLED', message: 'This account has been disabled.' },
  TOO_MANY_ATTEMPTS_TRY_LATER: { statusCode: 429, code: 'TOO_MANY_REQUESTS', message: 'Too many attempts. Try again later.' },
  OPERATION_NOT_ALLOWED: { statusCode: 400, code: 'OPERATION_NOT_ALLOWED', message: 'This authentication method is disabled.' },
};

function requireText(value, field) {
  if (typeof value !== 'string' || !value.trim()) {
    throw ApiError.badRequest(`${field} is required.`, { field });
  }
  return value.trim();
}

function getApiKey() {
  const apiKey = config.auth.firebase.webApiKey;
  if (!apiKey) {
    throw new ApiError('Firebase Authentication is not configured on the server.', {
      statusCode: 503,
      code: 'AUTH_NOT_CONFIGURED',
    });
  }
  return encodeURIComponent(apiKey);
}

function mapFirebaseError(message, operation) {
  const providerCode = String(message || '').split(':')[0].trim();
  if (providerCode === 'EMAIL_NOT_FOUND') {
    if (operation === 'reset-password') {
      return new ApiError('No account was found for this email.', {
        statusCode: 404,
        code: 'USER_NOT_FOUND',
      });
    }
    return new ApiError('Email or password is incorrect.', {
      statusCode: 401,
      code: 'INVALID_CREDENTIALS',
    });
  }

  const mapped = FIREBASE_ERRORS[providerCode];
  if (mapped) {
    return new ApiError(mapped.message, {
      statusCode: mapped.statusCode,
      code: mapped.code,
      details: { providerCode },
    });
  }

  return new ApiError('Firebase Authentication could not complete the request.', {
    statusCode: 502,
    code: 'AUTH_PROVIDER_ERROR',
    details: { providerCode: providerCode || 'UNKNOWN' },
  });
}

async function postFirebase(url, body, operation, contentType = 'application/json') {
  let response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': contentType },
      body: contentType === 'application/json' ? JSON.stringify(body) : body.toString(),
    });
  } catch (error) {
    throw new ApiError('Firebase Authentication is temporarily unavailable.', {
      statusCode: 503,
      code: 'AUTH_PROVIDER_UNAVAILABLE',
      cause: error,
    });
  }

  let payload;
  try {
    payload = await response.json();
  } catch (error) {
    throw new ApiError('Firebase Authentication returned an invalid response.', {
      statusCode: 502,
      code: 'AUTH_PROVIDER_ERROR',
      cause: error,
    });
  }

  if (!response.ok) {
    throw mapFirebaseError(payload?.error?.message, operation);
  }
  return payload;
}

function normalizeTokenResponse(payload) {
  const token = payload.idToken || payload.id_token;
  const refreshToken = payload.refreshToken || payload.refresh_token;
  const localId = payload.localId || payload.user_id;
  if (!token || !refreshToken || !localId) {
    throw new ApiError('Firebase Authentication returned an incomplete token response.', {
      statusCode: 502,
      code: 'AUTH_PROVIDER_ERROR',
    });
  }

  return {
    token,
    refreshToken,
    localId,
    email: payload.email || null,
    provider: 'firebase',
  };
}

async function signUp(email, password) {
  const normalizedEmail = requireText(email, 'email');
  if (typeof password !== 'string' || !password) {
    throw ApiError.badRequest('password is required.', { field: 'password' });
  }

  const payload = await postFirebase(
    `${IDENTITY_TOOLKIT_URL}/accounts:signUp?key=${getApiKey()}`,
    { email: normalizedEmail, password, returnSecureToken: true },
    'sign-up',
  );
  return normalizeTokenResponse(payload);
}

async function signIn(email, password) {
  const normalizedEmail = requireText(email, 'email');
  if (typeof password !== 'string' || !password) {
    throw ApiError.badRequest('password is required.', { field: 'password' });
  }

  const payload = await postFirebase(
    `${IDENTITY_TOOLKIT_URL}/accounts:signInWithPassword?key=${getApiKey()}`,
    { email: normalizedEmail, password, returnSecureToken: true },
    'sign-in',
  );
  return normalizeTokenResponse(payload);
}

async function refresh(refreshToken) {
  const token = requireText(refreshToken, 'refreshToken');
  const payload = await postFirebase(
    `${SECURE_TOKEN_URL}/token?key=${getApiKey()}`,
    new URLSearchParams({ grant_type: 'refresh_token', refresh_token: token }),
    'refresh',
    'application/x-www-form-urlencoded',
  );
  return normalizeTokenResponse(payload);
}

async function resetPassword(email) {
  const normalizedEmail = requireText(email, 'email');
  try {
    await postFirebase(
      `${IDENTITY_TOOLKIT_URL}/accounts:sendOobCode?key=${getApiKey()}`,
      { requestType: 'PASSWORD_RESET', email: normalizedEmail },
      'reset-password',
    );
  } catch (error) {
    if (error.code === 'USER_NOT_FOUND') return;
    throw error;
  }
}

module.exports = { signUp, signIn, refresh, resetPassword };
