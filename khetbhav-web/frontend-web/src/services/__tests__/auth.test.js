// Auth service behaviour under the mock provider (unit-test environment).
// These confirm the Firebase path is skipped so tests never touch the network
// or need real credentials.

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
  it('is not configured and never initialises Firebase', () => {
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

  it('maps Firebase error codes to friendly i18n keys', () => {
    expect(resolveAuthErrorKey({ code: 'auth/wrong-password' })).toBe('auth.errors.invalidCredentials');
    expect(resolveAuthErrorKey({ code: 'auth/invalid-credential' })).toBe('auth.errors.invalidCredentials');
    expect(resolveAuthErrorKey({ code: 'auth/user-not-found' })).toBe('auth.errors.userNotFound');
    expect(resolveAuthErrorKey({ code: 'auth/email-already-in-use' })).toBe('auth.errors.emailInUse');
    expect(resolveAuthErrorKey({ code: 'auth/weak-password' })).toBe('auth.errors.weakPassword');
    expect(resolveAuthErrorKey({ code: 'auth/too-many-requests' })).toBe('auth.errors.tooManyRequests');
    expect(resolveAuthErrorKey({ code: 'auth/unknown' })).toBe('auth.errors.generic');
  });
});
