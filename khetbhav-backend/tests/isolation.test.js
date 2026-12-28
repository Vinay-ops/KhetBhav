const request = require('supertest');
const { createApp } = require('../src/app');

const app = createApp();
const alice = () => authHeader('alice');
const bob = () => authHeader('bob');

const cropPayload = { name: 'Onion', season: 'rabi', cultivationStatus: 'sown', areaAcres: 2 };

describe('User data isolation', () => {
  test("one user cannot read, update or delete another user's crop", async () => {
    const created = await request(app).post('/api/crops').set(alice()).send(cropPayload);
    const cropId = created.body.id;

    expect((await request(app).get(`/api/crops/${cropId}`).set(bob())).status).toBe(404);
    expect((await request(app).patch(`/api/crops/${cropId}`).set(bob()).send({ name: 'Hacked' })).status).toBe(404);
    expect((await request(app).delete(`/api/crops/${cropId}`).set(bob())).status).toBe(404);
  });

  test("a user's list only contains their own crops", async () => {
    await request(app).post('/api/crops').set(alice()).send(cropPayload);
    const bobList = await request(app).get('/api/crops').set(bob());
    expect(bobList.body).toHaveLength(0);
  });

  test('a user cannot attach a transaction to another user\'s crop', async () => {
    const created = await request(app).post('/api/crops').set(alice()).send(cropPayload);
    const res = await request(app).post('/api/transactions').set(bob()).send({
      type: 'expense',
      cropId: created.body.id,
      categoryId: 'seeds',
      description: 'Sneaky',
      amount: 100,
      date: '2026-11-15',
    });
    expect(res.status).toBe(400);
    expect(res.body.error.details.cropId).toBeDefined();
  });

  test("transactions are isolated between users", async () => {
    const crop = await request(app).post('/api/crops').set(alice()).send(cropPayload);
    const tx = await request(app).post('/api/transactions').set(alice()).send({
      type: 'expense', cropId: crop.body.id, categoryId: 'seeds', description: 'Seeds', amount: 500, date: '2026-11-16',
    });

    expect((await request(app).get(`/api/transactions/${tx.body.id}`).set(bob())).status).toBe(404);
    expect((await request(app).get('/api/transactions').set(bob())).body).toHaveLength(0);
  });

  test("alerts are isolated between users", async () => {
    const alert = await request(app).post('/api/alerts').set(alice()).send({
      cropName: 'Onion', mandi: 'Lasalgaon APMC', condition: 'above', targetPrice: 2500,
    });
    expect((await request(app).get(`/api/alerts/${alert.body.id}`).set(bob())).status).toBe(404);
    expect((await request(app).delete(`/api/alerts/${alert.body.id}`).set(bob())).status).toBe(404);
  });
});
