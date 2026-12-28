const request = require('supertest');
const { createApp } = require('../src/app');

const app = createApp();
const user = () => authHeader('crop-user');
const MISSING_UUID = '00000000-0000-4000-8000-000000000000';

const cropPayload = (overrides = {}) => ({
  name: 'Wheat',
  variety: 'Lokwan',
  season: 'rabi',
  cultivationStatus: 'sown',
  areaAcres: 3.5,
  sowingDate: '2026-11-12',
  expectedHarvestDate: '2027-03-18',
  location: 'North Plot',
  farmName: 'My Farm',
  ...overrides,
});

describe('Crops CRUD', () => {
  test('creates a crop and returns 201 with a generated id', async () => {
    const res = await request(app).post('/api/crops').set(user()).send(cropPayload());
    expect(res.status).toBe(201);
    expect(res.body.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(res.body.name).toBe('Wheat');
    expect(res.body.season).toBe('rabi');
  });

  test('rejects a crop without a name', async () => {
    const res = await request(app).post('/api/crops').set(user()).send(cropPayload({ name: '' }));
    expect(res.status).toBe(400);
    expect(res.body.error.details.name).toBeDefined();
  });

  test('rejects an invalid season', async () => {
    const res = await request(app).post('/api/crops').set(user()).send(cropPayload({ season: 'summer' }));
    expect(res.status).toBe(400);
    expect(res.body.error.details.season).toBeDefined();
  });

  test('lists, filters and searches crops', async () => {
    await request(app).post('/api/crops').set(user()).send(cropPayload({ name: 'Wheat', season: 'rabi' }));
    await request(app).post('/api/crops').set(user()).send(cropPayload({ name: 'Soybean', season: 'kharif' }));

    const all = await request(app).get('/api/crops').set(user());
    expect(all.status).toBe(200);
    expect(all.body).toHaveLength(2);

    const kharif = await request(app).get('/api/crops?season=kharif').set(user());
    expect(kharif.body).toHaveLength(1);
    expect(kharif.body[0].name).toBe('Soybean');

    const search = await request(app).get('/api/crops?search=whe').set(user());
    expect(search.body).toHaveLength(1);
    expect(search.body[0].name).toBe('Wheat');
  });

  test('updates a crop with PATCH', async () => {
    const created = await request(app).post('/api/crops').set(user()).send(cropPayload());
    const res = await request(app)
      .patch(`/api/crops/${created.body.id}`)
      .set(user())
      .send({ cultivationStatus: 'harvested', areaAcres: 4 });
    expect(res.status).toBe(200);
    expect(res.body.cultivationStatus).toBe('harvested');
    expect(res.body.areaAcres).toBe(4);
  });

  test('rejects a malformed id with 400 and a missing id with 404', async () => {
    const bad = await request(app).get('/api/crops/not-a-uuid').set(user());
    expect(bad.status).toBe(400);

    const missing = await request(app).get(`/api/crops/${MISSING_UUID}`).set(user());
    expect(missing.status).toBe(404);
  });

  test('deletes a crop without financial history', async () => {
    const created = await request(app).post('/api/crops').set(user()).send(cropPayload());
    const res = await request(app).delete(`/api/crops/${created.body.id}`).set(user());
    expect(res.status).toBe(200);
    expect(res.body.deleted).toBe(true);

    const after = await request(app).get(`/api/crops/${created.body.id}`).set(user());
    expect(after.status).toBe(404);
  });

  test('protects financial history: delete requires confirmation, then force removes it', async () => {
    const created = await request(app).post('/api/crops').set(user()).send(cropPayload());
    const cropId = created.body.id;

    await request(app).post('/api/transactions').set(user()).send({
      type: 'expense',
      cropId,
      categoryId: 'seeds',
      description: 'Seeds',
      amount: 1500,
      date: '2026-11-15',
    });

    const blocked = await request(app).delete(`/api/crops/${cropId}`).set(user());
    expect(blocked.status).toBe(409);
    expect(blocked.body.error.details.requiresConfirmation).toBe(true);

    const forced = await request(app).delete(`/api/crops/${cropId}?force=true`).set(user());
    expect(forced.status).toBe(200);
    expect(forced.body.removedTransactions.expenses).toBe(1);

    const tx = await request(app).get('/api/transactions').set(user());
    expect(tx.body).toHaveLength(0);
  });
});
