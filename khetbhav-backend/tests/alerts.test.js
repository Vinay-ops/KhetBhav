const request = require('supertest');
const { createApp } = require('../src/app');

const app = createApp();
const user = () => authHeader('alert-user');
const MISSING_UUID = '00000000-0000-4000-8000-000000000000';

const alertPayload = (overrides = {}) => ({
  cropName: 'Tomato',
  mandi: 'Pune APMC',
  condition: 'above',
  targetPrice: 2000,
  ...overrides,
});

describe('Price alerts', () => {
  test('creates an alert and returns normalised fields', async () => {
    const res = await request(app).post('/api/alerts').set(user()).send(alertPayload());
    expect(res.status).toBe(201);
    expect(res.body.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(res.body.cropName).toBe('Tomato');
    expect(res.body.condition).toBe('above');
    expect(res.body.targetPrice).toBe(2000);
    expect(res.body.enabled).toBe(true);
    expect(res.body.lastTriggeredAt).toBe(null);
  });

  test('rejects an alert without a commodity and with a non-positive target', async () => {
    expect((await request(app).post('/api/alerts').set(user()).send(alertPayload({ cropName: '' }))).status).toBe(400);
    expect((await request(app).post('/api/alerts').set(user()).send(alertPayload({ targetPrice: 0 }))).status).toBe(400);
  });

  test('lists alerts and applies the enabled and commodity filters', async () => {
    const created = await request(app).post('/api/alerts').set(user()).send(alertPayload());
    await request(app).post('/api/alerts').set(user()).send(alertPayload({ cropName: 'Wheat', enabled: false }));

    const all = await request(app).get('/api/alerts').set(user());
    expect(all.body).toHaveLength(2);

    const enabled = await request(app).get('/api/alerts?enabled=true').set(user());
    expect(enabled.body).toHaveLength(1);
    expect(enabled.body[0].id).toBe(created.body.id);

    const byCrop = await request(app).get('/api/alerts?cropName=Wheat').set(user());
    expect(byCrop.body).toHaveLength(1);
    expect(byCrop.body[0].cropName).toBe('Wheat');
  });

  test('updates an alert target price and condition', async () => {
    const created = await request(app).post('/api/alerts').set(user()).send(alertPayload());
    const res = await request(app)
      .put(`/api/alerts/${created.body.id}`)
      .set(user())
      .send({ targetPrice: 2500, condition: 'below' });
    expect(res.status).toBe(200);
    expect(res.body.targetPrice).toBe(2500);
    expect(res.body.condition).toBe('below');
  });

  test('an alert triggers when the current market price meets the condition', async () => {
    await request(app).post('/api/mandi-prices').set(user()).send({
      mandi: 'Pune APMC', commodity: 'Tomato', modalPrice: 2200, updatedDate: '2026-06-15',
    });

    const alert = await request(app).post('/api/alerts').set(user()).send(alertPayload({ condition: 'above', targetPrice: 2000 }));
    expect(alert.status).toBe(201);
    expect(alert.body.currentPrice).toBe(2200);
    expect(alert.body.lastTriggeredAt).toBeTruthy();
    expect(alert.body.lastTriggeredPrice).toBe(2200);

    const history = await request(app).get('/api/alerts/history').set(user());
    expect(history.body).toHaveLength(1);
    expect(history.body[0]).toEqual(expect.objectContaining({ cropName: 'Tomato', triggeredPrice: 2200 }));
  });

  test('an alert does not trigger when the condition is not met', async () => {
    await request(app).post('/api/mandi-prices').set(user()).send({
      mandi: 'Pune APMC', commodity: 'Tomato', modalPrice: 2200, updatedDate: '2026-06-15',
    });

    const alert = await request(app).post('/api/alerts').set(user()).send(alertPayload({ condition: 'below', targetPrice: 2000 }));
    expect(alert.body.currentPrice).toBe(2200);
    expect(alert.body.lastTriggeredAt).toBe(null);
  });

  test('deletes an alert', async () => {
    const created = await request(app).post('/api/alerts').set(user()).send(alertPayload());
    expect((await request(app).delete(`/api/alerts/${created.body.id}`).set(user())).status).toBe(200);
    expect((await request(app).get(`/api/alerts/${created.body.id}`).set(user())).status).toBe(404);
  });

  test('rejects a malformed id with 400 and a missing id with 404', async () => {
    expect((await request(app).get('/api/alerts/not-a-uuid').set(user())).status).toBe(400);
    expect((await request(app).get(`/api/alerts/${MISSING_UUID}`).set(user())).status).toBe(404);
  });
});
