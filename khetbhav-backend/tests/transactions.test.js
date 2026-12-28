const request = require('supertest');
const { createApp } = require('../src/app');

const app = createApp();
const user = () => authHeader('diary-user');

async function makeCrop(headers = user()) {
  const res = await request(app)
    .post('/api/crops')
    .set(headers)
    .send({ name: 'Soybean', season: 'kharif', cultivationStatus: 'growing', areaAcres: 4 });
  return res.body.id;
}

describe('Crop Diary (expenses & sales)', () => {
  test('records an expense', async () => {
    const cropId = await makeCrop();
    const res = await request(app).post('/api/transactions').set(user()).send({
      type: 'expense', cropId, categoryId: 'seeds', description: 'Seeds', amount: 4800, date: '2026-06-18',
    });
    expect(res.status).toBe(201);
    expect(res.body.type).toBe('expense');
    expect(res.body.amount).toBe(4800);
    expect(res.body.categoryId).toBe('seeds');
  });

  test('records a sale and computes the amount from quantity × price', async () => {
    const cropId = await makeCrop();
    const res = await request(app).post('/api/transactions').set(user()).send({
      type: 'income', cropId, quantity: 12, unit: 'qtl', pricePerUnit: 4480, date: '2026-10-14', mandi: 'Yeola APMC',
    });
    expect(res.status).toBe(201);
    expect(res.body.type).toBe('income');
    expect(res.body.amount).toBe(53760);
    expect(res.body.categoryId).toBe('crop-sale');
    expect(res.body.mandi).toBe('Yeola APMC');
  });

  test('rejects an expense without an amount and a sale without a quantity', async () => {
    const cropId = await makeCrop();
    const badExpense = await request(app).post('/api/transactions').set(user()).send({
      type: 'expense', cropId, description: 'No amount', date: '2026-06-18',
    });
    expect(badExpense.status).toBe(400);

    const badSale = await request(app).post('/api/transactions').set(user()).send({
      type: 'income', cropId, pricePerUnit: 100, date: '2026-06-18',
    });
    expect(badSale.status).toBe(400);
  });

  test('rejects an unknown transaction type', async () => {
    const cropId = await makeCrop();
    const res = await request(app).post('/api/transactions').set(user()).send({
      type: 'transfer', cropId, amount: 10, date: '2026-06-18',
    });
    expect(res.status).toBe(400);
  });

  test('filters by type and by date range', async () => {
    const cropId = await makeCrop();
    await request(app).post('/api/transactions').set(user()).send({ type: 'expense', cropId, categoryId: 'seeds', description: 'A', amount: 100, date: '2026-06-01' });
    await request(app).post('/api/transactions').set(user()).send({ type: 'income', cropId, quantity: 1, pricePerUnit: 100, date: '2026-07-01' });

    const expenses = await request(app).get('/api/transactions?type=expense').set(user());
    expect(expenses.body).toHaveLength(1);
    expect(expenses.body[0].type).toBe('expense');

    const ranged = await request(app).get('/api/transactions?from=2026-06-15&to=2026-12-31').set(user());
    expect(ranged.body).toHaveLength(1);
    expect(ranged.body[0].date).toBe('2026-07-01');
  });

  test('updates an expense and recomputes a sale total', async () => {
    const cropId = await makeCrop();
    const expense = await request(app).post('/api/transactions').set(user()).send({ type: 'expense', cropId, categoryId: 'seeds', description: 'A', amount: 100, date: '2026-06-01' });
    const updated = await request(app).patch(`/api/transactions/${expense.body.id}`).set(user()).send({ amount: 250 });
    expect(updated.body.amount).toBe(250);

    const sale = await request(app).post('/api/transactions').set(user()).send({ type: 'income', cropId, quantity: 2, unit: 'qtl', pricePerUnit: 100, date: '2026-07-01' });
    const saleUpdated = await request(app).patch(`/api/transactions/${sale.body.id}`).set(user()).send({ quantity: 5 });
    expect(saleUpdated.body.amount).toBe(500);
  });

  test('moving a sale to an expense is supported without mixing fields', async () => {
    const cropId = await makeCrop();
    const sale = await request(app).post('/api/transactions').set(user()).send({ type: 'income', cropId, quantity: 2, pricePerUnit: 100, date: '2026-07-01' });
    const res = await request(app).patch(`/api/transactions/${sale.body.id}`).set(user()).send({ type: 'expense', categoryId: 'labour', amount: 800 });
    expect(res.status).toBe(200);
    expect(res.body.type).toBe('expense');
    expect(res.body.amount).toBe(800);
    expect(res.body.quantity).toBeUndefined();
  });

  test('summarises totals and margin', async () => {
    const cropId = await makeCrop();
    await request(app).post('/api/transactions').set(user()).send({ type: 'expense', cropId, categoryId: 'seeds', description: 'A', amount: 1000, date: '2026-06-01' });
    await request(app).post('/api/transactions').set(user()).send({ type: 'income', cropId, quantity: 10, pricePerUnit: 200, date: '2026-07-01' });

    const summary = await request(app).get('/api/transactions/summary').set(user());
    expect(summary.body.income).toBe(2000);
    expect(summary.body.expenses).toBe(1000);
    expect(summary.body.net).toBe(1000);
    expect(summary.body.margin).toBe(50);
  });

  test('deletes a transaction', async () => {
    const cropId = await makeCrop();
    const tx = await request(app).post('/api/transactions').set(user()).send({ type: 'expense', cropId, categoryId: 'seeds', description: 'A', amount: 100, date: '2026-06-01' });
    const res = await request(app).delete(`/api/transactions/${tx.body.id}`).set(user());
    expect(res.status).toBe(200);

    const after = await request(app).get(`/api/transactions/${tx.body.id}`).set(user());
    expect(after.status).toBe(404);
  });
});
