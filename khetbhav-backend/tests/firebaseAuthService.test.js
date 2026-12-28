jest.mock('../src/config/environment', () => ({
  auth: { firebase: { webApiKey: 'test-api-key' } },
}));

const firebaseAuthService = require('../src/services/firebaseAuthService');

describe('Firebase Authentication REST client', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.clearAllMocks();
  });

  test('signs up through Identity Toolkit and returns normalized tokens', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        idToken: 'id-token',
        refreshToken: 'refresh-token',
        localId: 'firebase-user-id',
        email: 'farmer@example.com',
      }),
    });

    await expect(firebaseAuthService.signUp('farmer@example.com', 'password123')).resolves.toEqual({
      token: 'id-token',
      refreshToken: 'refresh-token',
      localId: 'firebase-user-id',
      email: 'farmer@example.com',
      provider: 'firebase',
    });
    expect(global.fetch).toHaveBeenCalledWith(
      'https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=test-api-key',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          email: 'farmer@example.com',
          password: 'password123',
          returnSecureToken: true,
        }),
      }),
    );
  });

  test('maps Firebase account conflicts to a stable API error', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      json: async () => ({ error: { message: 'EMAIL_EXISTS' } }),
    });

    await expect(firebaseAuthService.signUp('farmer@example.com', 'password123')).rejects.toMatchObject({
      statusCode: 409,
      code: 'EMAIL_IN_USE',
    });
  });

  test('refreshes ID tokens using the Secure Token endpoint', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        id_token: 'new-id-token',
        refresh_token: 'new-refresh-token',
        user_id: 'firebase-user-id',
        email: 'farmer@example.com',
      }),
    });

    await expect(firebaseAuthService.refresh('old-refresh-token')).resolves.toMatchObject({
      token: 'new-id-token',
      refreshToken: 'new-refresh-token',
      localId: 'firebase-user-id',
    });
    expect(global.fetch).toHaveBeenCalledWith(
      'https://securetoken.googleapis.com/v1/token?key=test-api-key',
      expect.objectContaining({
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'grant_type=refresh_token&refresh_token=old-refresh-token',
      }),
    );
  });
});
