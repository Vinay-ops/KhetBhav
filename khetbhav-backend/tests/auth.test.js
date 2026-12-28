const request = require('supertest');
const { createApp } = require('../src/app');
const { getRepositories } = require('../src/repositories');
const config = require('../src/config/environment');

const app = createApp();

describe('Authentication & authorization', () => {
  test('health endpoint is public', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  test('protected route requires a bearer token', async () => {
    const res = await request(app).get('/api/crops');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  test('a malformed token is rejected', async () => {
    const res = await request(app).get('/api/crops').set('Authorization', 'Bearer not-a-real-token');
    expect(res.status).toBe(401);
  });

  test('a dev token issued by the auth endpoint authenticates a request', async () => {
    const issue = await request(app).post('/api/auth/dev-token').send({ email: 'farmer@test.local' });
    expect(issue.status).toBe(200);
    expect(typeof issue.body.token).toBe('string');

    const me = await request(app).get('/api/users/me').set('Authorization', `Bearer ${issue.body.token}`);
    expect(me.status).toBe(200);
    expect(me.body.email).toBe('farmer@test.local');
  });

  test('registration endpoint proxies Firebase and returns tokens', async () => {
    const originalApiKey = config.auth.firebase.webApiKey;
    const originalFetch = global.fetch;
    config.auth.firebase.webApiKey = 'test-api-key';
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        idToken: 'id-token',
        refreshToken: 'refresh-token',
        localId: 'firebase-user-id',
        email: 'farmer@example.com',
      }),
    });

    try {
      const response = await request(app)
        .post('/api/auth/register')
        .send({ email: 'farmer@example.com', password: 'password123' });

      expect(response.status).toBe(201);
      expect(response.body).toMatchObject({
        token: 'id-token',
        refreshToken: 'refresh-token',
        localId: 'firebase-user-id',
        provider: 'firebase',
      });
    } finally {
      config.auth.firebase.webApiKey = originalApiKey;
      global.fetch = originalFetch;
    }
  });

  test('the same identity always maps to the same local user', async () => {
    const first = await request(app).get('/api/users/me').set(authHeader('stable-user'));
    const second = await request(app).get('/api/users/me').set(authHeader('stable-user'));
    expect(first.body.id).toBe(second.body.id);
  });

  test('a disabled account is forbidden', async () => {
    const me = await request(app).get('/api/users/me').set(authHeader('disabled-user'));
    expect(me.status).toBe(200);

    const { users } = getRepositories();
    await users.update(me.body.id, { disabled: true });

    const res = await request(app).get('/api/users/me').set(authHeader('disabled-user'));
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });
});
