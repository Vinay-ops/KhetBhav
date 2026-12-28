// Auth service behaviour under the mock provider (unit-test environment).
// These confirm auth is skipped so tests never touch the network.

import { describe, it, expect } from 'vitest';
import {
  AUTH_CONFIGURED,
  AuthError,
  bootstrapAuth,
  getIdToken,
  onAuthChanged,
  resolveAuthErrorKey,
  signInWithEmail,
  signOutUser,
} from '../auth/authService';

describe('authService (mock provider path)', () => {
  it('is not configured when the mock provider is active', () => {
    expect(AUTH_CONFIGURED).toBe(false);
  });

  it('resolves bootstrapAuth immediately with null', async () => {
    await expect(bootstrapAuth()).resolves.toBeNull();
  });

  it('notifies subscribers with the current (null) user', async () => {
    const seen = [];
    const unsubscribe = onAuthChanged((user) => seen.push(user));
    await bootstrapAuth();
    expect(seen).toContain(null);
    expect(typeof unsubscribe).toBe('function');
    unsubscribe();
  });

  it('returns a null ID token', async () => {
    expect(await getIdToken()).toBeNull();
  });

  it('signs out quietly and rejects sign-in as not configured', async () => {
    await expect(signOutUser()).resolves.toBeUndefined();
    await expect(signInWithEmail('a@b.com', 'secret')).rejects.toBeInstanceOf(AuthError);
    await expect(signInWithEmail('a@b.com', 'secret')).rejects.toMatchObject({
      messageKey: 'auth.errors.notConfigured',
    });
  });

  it('maps backend auth error codes to friendly i18n keys', () => {
    expect(resolveAuthErrorKey({ code: 'INVALID_CREDENTIALS' })).toBe('auth.errors.invalidCredentials');
    expect(resolveAuthErrorKey({ code: 'USER_DISABLED' })).toBe('auth.errors.userDisabled');
    expect(resolveAuthErrorKey({ code: 'EMAIL_IN_USE' })).toBe('auth.errors.emailInUse');
    expect(resolveAuthErrorKey({ code: 'WEAK_PASSWORD' })).toBe('auth.errors.weakPassword');
    expect(resolveAuthErrorKey({ code: 'TOO_MANY_REQUESTS' })).toBe('auth.errors.tooManyRequests');
    expect(resolveAuthErrorKey({ code: 'OPERATION_NOT_ALLOWED' })).toBe('auth.errors.operationNotAllowed');
    expect(resolveAuthErrorKey({ code: 'UNKNOWN' })).toBe('auth.errors.generic');
  });
});
