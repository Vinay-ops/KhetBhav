const request = require('supertest');
const { createApp } = require('../src/app');

const app = createApp();
const user = () => authHeader('mandi-user');
const MISSING_UUID = '00000000-0000-4000-8000-000000000000';

const ratePayload = (overrides = {}) => ({
  mandi: 'Lasalgaon APMC',
  commodity: 'Onion',
  variety: 'Local',
  district: 'Nashik',
  state: 'Maharashtra',
  modalPrice: 2400,
  transportCostPerQtl: 150,
  updatedDate: '2026-06-15',
  ...overrides,
});

describe('Mandi markets & prices', () => {
  test('records a price and derives min/max and net return per quintal', async () => {
    const res = await request(app).post('/api/mandi-prices').set(user()).send(ratePayload());
    expect(res.status).toBe(201);
    expect(res.body.commodity).toBe('Onion');
    expect(res.body.modalPrice).toBe(2400);
    expect(res.body.minPrice).toBe(2160);
    expect(res.body.maxPrice).toBe(2640);
    expect(res.body.netReturnPerQtl).toBe(2250);
    expect(res.body.source).toBe('Manual entry');
    expect(res.body.isDemonstration).toBe(false);
    expect(res.body.updatedDate).toBe('2026-06-15');
  });

  test('rejects a price without a mandi name and without a positive modal price', async () => {
    const noMandi = await request(app).post('/api/mandi-prices').set(user()).send(ratePayload({ mandi: '' }));
    expect(noMandi.status).toBe(400);

    const noPrice = await request(app).post('/api/mandi-prices').set(user()).send(ratePayload({ modalPrice: 0 }));
    expect(noPrice.status).toBe(400);
  });

  test('filters prices by commodity, price range and search', async () => {
    await request(app).post('/api/mandi-prices').set(user()).send(ratePayload({ commodity: 'Onion', modalPrice: 2400 }));
    await request(app).post('/api/mandi-prices').set(user()).send(ratePayload({ commodity: 'Wheat', modalPrice: 3000, mandi: 'Yeola APMC' }));

    const onion = await request(app).get('/api/mandi-prices?commodity=Onion').set(user());
    expect(onion.body).toHaveLength(1);
    expect(onion.body[0].commodity).toBe('Onion');

    const ranged = await request(app).get('/api/mandi-prices?minPrice=2500').set(user());
    expect(ranged.body).toHaveLength(1);
    expect(ranged.body[0].commodity).toBe('Wheat');

    const search = await request(app).get('/api/mandi-prices?search=yeola').set(user());
    expect(search.body).toHaveLength(1);
    expect(search.body[0].mandi).toBe('Yeola APMC');
  });

  test('compares a commodity across mandis and returns the best net return', async () => {
    await request(app).post('/api/mandi-prices').set(user()).send(ratePayload({ mandi: 'A APMC', modalPrice: 2000, transportCostPerQtl: 100 }));
    await request(app).post('/api/mandi-prices').set(user()).send(ratePayload({ mandi: 'B APMC', modalPrice: 2400, transportCostPerQtl: 200 }));

    const res = await request(app).get('/api/mandi-prices/compare?commodity=Onion').set(user());
    expect(res.status).toBe(200);
    expect(res.body.count).toBe(2);
    expect(res.body.minModalPrice).toBe(2000);
    expect(res.body.maxModalPrice).toBe(2400);
    // B nets 2200/qtl vs A's 1900/qtl.
    expect(res.body.best.mandi).toBe('B APMC');
    expect(res.body.prices[0].netReturnPerQtl).toBeGreaterThanOrEqual(res.body.prices[1].netReturnPerQtl);
  });

  test('reports an unavailable comparison when nothing is recorded', async () => {
    const res = await request(app).get('/api/mandi-prices/compare?commodity=Cotton').set(user());
    expect(res.status).toBe(200);
    expect(res.body.count).toBe(0);
    expect(res.body.unavailable).toBe(true);
    expect(res.body.best).toBe(null);
  });

  test('derives monthly history buckets from stored prices', async () => {
    await request(app).post('/api/mandi-prices').set(user()).send(ratePayload({ updatedDate: '2026-06-10', modalPrice: 2000 }));
    await request(app).post('/api/mandi-prices').set(user()).send(ratePayload({ updatedDate: '2026-06-20', modalPrice: 2400 }));
    await request(app).post('/api/mandi-prices').set(user()).send(ratePayload({ updatedDate: '2026-07-05', modalPrice: 2600 }));

    const res = await request(app).get('/api/mandi/history?commodity=Onion').set(user());
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
    expect(res.body[0]).toEqual(expect.objectContaining({ monthKey: '2026-06', modalPrice: 2200, sampleCount: 2 }));
    expect(res.body[1]).toEqual(expect.objectContaining({ monthKey: '2026-07', modalPrice: 2600, sampleCount: 1 }));
  });

  test('lists mandi markets derived from recorded prices', async () => {
    await request(app).post('/api/mandi-prices').set(user()).send(ratePayload({ mandi: 'Lasalgaon APMC' }));
    const res = await request(app).get('/api/mandis').set(user());
    expect(res.status).toBe(200);
    expect(res.body.some((market) => market.name === 'Lasalgaon APMC')).toBe(true);
  });

  test('only the recorder may edit or delete a manually-recorded price', async () => {
    const created = await request(app).post('/api/mandi-prices').set(user()).send(ratePayload());
    const other = authHeader('other-farmer');

    expect((await request(app).put(`/api/mandi-prices/${created.body.id}`).set(other).send({ modalPrice: 3000 })).status).toBe(403);
    expect((await request(app).delete(`/api/mandi-prices/${created.body.id}`).set(other)).status).toBe(403);

    const updated = await request(app).put(`/api/mandi-prices/${created.body.id}`).set(user()).send({ modalPrice: 3000 });
    expect(updated.status).toBe(200);
    expect(updated.body.modalPrice).toBe(3000);
    expect(updated.body.netReturnPerQtl).toBe(2850);
  });

  test('rejects a malformed id with 400 and a missing id with 404', async () => {
    expect((await request(app).get('/api/mandi-prices/not-a-uuid').set(user())).status).toBe(400);
    expect((await request(app).get(`/api/mandi-prices/${MISSING_UUID}`).set(user())).status).toBe(404);
  });

  test('a recorded price re-evaluates matching price alerts', async () => {
    await request(app).post('/api/alerts').set(user()).send({
      cropName: 'Onion', mandi: 'Lasalgaon APMC', condition: 'above', targetPrice: 2500,
    });
    await request(app).post('/api/mandi-prices').set(user()).send(ratePayload({ modalPrice: 3000 }));

    const alerts = await request(app).get('/api/alerts').set(user());
    expect(alerts.body[0].currentPrice).toBe(3000);
    expect(alerts.body[0].lastTriggeredAt).toBeTruthy();
    expect(alerts.body[0].lastTriggeredPrice).toBe(3000);

    const history = await request(app).get('/api/alerts/history').set(user());
    expect(history.body).toHaveLength(1);
    expect(history.body[0].triggeredPrice).toBe(3000);
  });
});
