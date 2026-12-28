const request = require('supertest');
const { createApp } = require('../src/app');

const app = createApp();
const user = () => authHeader('analytics-user');

async function makeCrop(payload) {
  const res = await request(app).post('/api/crops').set(user()).send(payload);
  return res.body.id;
}

async function addExpense(cropId, categoryId, amount, date = '2026-06-10') {
  return request(app).post('/api/transactions').set(user()).send({
    type: 'expense', cropId, categoryId, description: categoryId, amount, date,
  });
}

async function addSale(cropId, quantity, pricePerUnit, date = '2026-07-10') {
  return request(app).post('/api/transactions').set(user()).send({
    type: 'income', cropId, quantity, unit: 'qtl', pricePerUnit, date,
  });
}

/**
 * Scenario:
 *   Crop A (rabi, growing, 5 ac):   seeds 1000 + labour 500, sale 10 x 300 = 3000
 *   Crop B (kharif, harvested, 3 ac): sale 5 x 200 = 1000
 *   Totals: income 4000, expenses 1500, net 2500, margin 62.5%
 */
async function seedScenario() {
  const cropA = await makeCrop({ name: 'Wheat', season: 'rabi', cultivationStatus: 'growing', areaAcres: 5 });
  const cropB = await makeCrop({ name: 'Soybean', season: 'kharif', cultivationStatus: 'harvested', areaAcres: 3 });
  await addExpense(cropA, 'seeds', 1000);
  await addExpense(cropA, 'labour', 500);
  await addSale(cropA, 10, 300);
  await addSale(cropB, 5, 200);
  return { cropA, cropB };
}

describe('Dashboard aggregations', () => {
  test('overview derives totals, crop counts and top crops from stored data', async () => {
    await seedScenario();
    const res = await request(app).get('/api/dashboard/overview').set(user());
    expect(res.status).toBe(200);
    expect(res.body.totals.income).toBe(4000);
    expect(res.body.totals.expenses).toBe(1500);
    expect(res.body.totals.netProfit).toBe(2500);
    expect(res.body.totals.margin).toBe(62.5);
    expect(res.body.crops.total).toBe(2);
    expect(res.body.crops.active).toBe(1);
    expect(res.body.crops.harvested).toBe(1);
    expect(res.body.crops.totalAreaAcres).toBe(8);
    expect(res.body.transactionCounts).toEqual({ total: 4, expenses: 2, sales: 2 });
    expect(res.body.topCrops[0].name).toBe('Wheat');
    expect(res.body.topCrops[0].net).toBe(1500);
  });

  test('overview is empty (all zeros) for a user with no data', async () => {
    const res = await request(app).get('/api/dashboard/overview').set(user());
    expect(res.body.totals).toEqual({ income: 0, expenses: 0, netProfit: 0, margin: 0 });
    expect(res.body.crops.total).toBe(0);
  });

  test('overview can be scoped to a single season', async () => {
    await seedScenario();
    const res = await request(app).get('/api/dashboard/overview?season=rabi').set(user());
    expect(res.body.totals.income).toBe(3000);
    expect(res.body.totals.expenses).toBe(1500);
    expect(res.body.crops.total).toBe(1);
  });

  test('transactions returns totals and a limited recent list', async () => {
    await seedScenario();
    const res = await request(app).get('/api/dashboard/transactions?limit=2').set(user());
    expect(res.status).toBe(200);
    expect(res.body.count).toBe(4);
    expect(res.body.recent).toHaveLength(2);
    expect(res.body.totals.net).toBe(2500);
  });

  test('dashboard crops returns per-crop financials', async () => {
    await seedScenario();
    const res = await request(app).get('/api/dashboard/crops').set(user());
    expect(res.status).toBe(200);
    const wheat = res.body.crops.find((row) => row.name === 'Wheat');
    expect(wheat.financials).toEqual({ income: 3000, expenses: 1500, net: 1500, margin: 50 });
  });

  test('financial performance exposes monthly series, expense breakdown and season comparison', async () => {
    await seedScenario();
    const res = await request(app).get('/api/dashboard/financial-performance').set(user());
    expect(res.status).toBe(200);
    expect(res.body.totals.netProfit).toBe(2500);
    expect(res.body.monthlySeries).toHaveLength(6);
    expect(res.body.expenseBreakdown[0]).toEqual(expect.objectContaining({ categoryId: 'seeds', amount: 1000 }));
    const rabi = res.body.seasonComparison.find((row) => row.seasonId === 'rabi');
    expect(rabi.revenue).toBe(3000);
    expect(rabi.investment).toBe(1500);
    expect(rabi.profit).toBe(1500);
  });
});

describe('Profit analysis', () => {
  test('overview returns the canonical actual profit figures', async () => {
    await seedScenario();
    const res = await request(app).get('/api/analytics/overview').set(user());
    expect(res.status).toBe(200);
    expect(res.body.actual.totalSales).toBe(4000);
    expect(res.body.actual.totalExpenses).toBe(1500);
    expect(res.body.actual.netProfit).toBe(2500);
    expect(res.body.actual.profitMargin).toBe(62.5);
  });

  test('profit margin is zero when there is no revenue', async () => {
    const crop = await makeCrop({ name: 'Wheat', season: 'rabi', cultivationStatus: 'growing', areaAcres: 2 });
    await addExpense(crop, 'seeds', 800);
    const res = await request(app).get('/api/analytics/overview').set(user());
    expect(res.body.actual.totalSales).toBe(0);
    expect(res.body.actual.netProfit).toBe(-800);
    expect(res.body.actual.profitMargin).toBe(0);
  });

  test('crop profitability is ranked with a profitable flag', async () => {
    await seedScenario();
    const res = await request(app).get('/api/analytics/crops').set(user());
    expect(res.status).toBe(200);
    expect(res.body.crops[0].name).toBe('Wheat');
    expect(res.body.crops[0].net).toBe(1500);
    expect(res.body.crops[0].profitable).toBe(true);
    expect(res.body.crops[0].margin).toBe(50);
  });

  test('expenses breakdown sums to the total and lists by category', async () => {
    await seedScenario();
    const res = await request(app).get('/api/analytics/expenses').set(user());
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(1500);
    expect(res.body.breakdown[0]).toEqual(expect.objectContaining({ categoryId: 'seeds', amount: 1000, percent: 66.67 }));
    expect(res.body.byMonth).toHaveLength(6);
  });

  test('trends returns a six-month income/expense/profit series', async () => {
    await seedScenario();
    const res = await request(app).get('/api/analytics/trends').set(user());
    expect(res.status).toBe(200);
    expect(res.body.months).toBe(6);
    expect(res.body.series).toHaveLength(6);
  });

  test('season comparison rolls up investment, revenue and profit per season', async () => {
    await seedScenario();
    const res = await request(app).get('/api/analytics/season-comparison').set(user());
    expect(res.status).toBe(200);
    expect(res.body.seasons).toHaveLength(3);
    const kharif = res.body.seasons.find((row) => row.seasonId === 'kharif');
    expect(kharif.revenue).toBe(1000);
    expect(kharif.profit).toBe(1000);
    expect(kharif.cropCount).toBe(1);
  });

  test('reports returns a per-crop printable summary', async () => {
    await seedScenario();
    const res = await request(app).get('/api/analytics/reports').set(user());
    expect(res.status).toBe(200);
    expect(res.body.summary.totalSales).toBe(4000);
    expect(res.body.summary.netProfit).toBe(2500);
    expect(res.body.summary.cropCount).toBe(2);
    expect(res.body.summary.totalAreaAcres).toBe(8);
    expect(res.body.crops).toHaveLength(2);
  });

  test('rejects an invalid season filter', async () => {
    const res = await request(app).get('/api/analytics/overview?season=summer').set(user());
    expect(res.status).toBe(400);
  });
});
