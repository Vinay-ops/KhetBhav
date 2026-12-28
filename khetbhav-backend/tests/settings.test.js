const request = require('supertest');
const { createApp } = require('../src/app');

const app = createApp();
const user = () => authHeader('settings-user');

describe('User settings (profile & preferences)', () => {
  test('returns a default profile derived from the verified identity', async () => {
    const res = await request(app).get('/api/users/me').set(user());
    expect(res.status).toBe(200);
    expect(res.body.email).toBe('settings-user@test.local');
    expect(res.body.name).toBe('settings-user');
    expect(res.body.primaryFarm).toBe('My Farm');
    expect(res.body.totalLandAcres).toBe(0);
    expect(res.body.language).toBe('en');
    expect(res.body.theme).toBe('light');
    expect(res.body.notifications.priceAlerts).toBe(true);
    expect(res.body.notifications.weeklySummary).toBe(false);
  });

  test('updates profile fields and persists them across requests', async () => {
    await request(app).patch('/api/users/me').set(user()).send({
      name: 'Ramesh Patil',
      primaryFarm: 'Pimpalgaon Baswant',
      totalLandAcres: 9.5,
      village: 'Pimpalgaon',
    });

    const res = await request(app).get('/api/users/me').set(user());
    expect(res.body.name).toBe('Ramesh Patil');
    expect(res.body.primaryFarm).toBe('Pimpalgaon Baswant');
    expect(res.body.totalLandAcres).toBe(9.5);
    expect(res.body.village).toBe('Pimpalgaon');
  });

  test('updating preferences changes language and theme', async () => {
    const res = await request(app).put('/api/users/me/preferences').set(user()).send({ language: 'mr', theme: 'dark' });
    expect(res.status).toBe(200);
    expect(res.body.language).toBe('mr');
    expect(res.body.theme).toBe('dark');

    const profile = await request(app).get('/api/users/me').set(user());
    expect(profile.body.language).toBe('mr');
    expect(profile.body.theme).toBe('dark');
  });

  test('updating notification preferences', async () => {
    const res = await request(app)
      .patch('/api/users/me/preferences')
      .set(user())
      .send({ notifications: { weeklySummary: true, push: false } });
    expect(res.body.notifications.weeklySummary).toBe(true);
    expect(res.body.notifications.push).toBe(false);
  });

  test('rejects an invalid email and an unknown language', async () => {
    expect((await request(app).patch('/api/users/me').set(user()).send({ email: 'not-an-email' })).status).toBe(400);
    expect((await request(app).patch('/api/users/me').set(user()).send({ language: 'fr' })).status).toBe(400);
  });

  test('the /me aliases resolve to the same profile and preferences', async () => {
    const profile = await request(app).get('/api/me/profile').set(user());
    expect(profile.status).toBe(200);
    expect(profile.body.id).toBeTruthy();

    const prefs = await request(app).get('/api/me/preferences').set(user());
    expect(prefs.status).toBe(200);
    expect(prefs.body.unit).toBe('qtl');
  });

  test("a user only ever writes to their own record", async () => {
    await request(app).patch('/api/users/me').set(authHeader('alice')).send({ name: 'Alice' });
    const bob = await request(app).get('/api/users/me').set(authHeader('bob'));
    expect(bob.body.name).toBe('bob');
  });

  test('reset-demo repopulates clearly-labelled demonstration data', async () => {
    const res = await request(app).post('/api/me/reset-demo').set(user());
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    const crops = await request(app).get('/api/crops').set(user());
    expect(crops.body).toHaveLength(5);

    const transactions = await request(app).get('/api/transactions').set(user());
    expect(transactions.body).toHaveLength(17);

    const rates = await request(app).get('/api/mandi/rates').set(user());
    expect(rates.body).toHaveLength(6);
    expect(rates.body.every((row) => row.isDemonstration)).toBe(true);
    expect(rates.body[0].source).toBe('Demonstration data');
  });
});
