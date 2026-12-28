// Demonstration data seeder (development / test only).
//
// Reproduces the approved sample dataset so the running application has
// content before a farmer enters their own records. Everything created here is
// clearly labelled: mandi rates carry `isDemonstration: true` and
// `source: 'Demonstration data'`. This module is only reachable when
// `config.enableDemoSeed` is true, which is impossible in production.

const cropsService = require('./cropsService');
const transactionsService = require('./transactionsService');
const mandiService = require('./mandiService');
const alertsService = require('./alertsService');

const CROPS = [
  { key: 'wheat', name: 'Wheat', variety: 'Lokwan', season: 'rabi', areaAcres: 3.5, sowingDate: '2026-11-12', expectedHarvestDate: '2027-03-18', cultivationStatus: 'growing', location: 'North Plot', farmName: 'Pimpalgaon Baswant' },
  { key: 'onion', name: 'Onion', variety: 'N-53 Red Nashik', season: 'rabi', areaAcres: 3.0, sowingDate: '2026-10-25', expectedHarvestDate: '2027-02-20', cultivationStatus: 'growing', location: 'East Plot', farmName: 'Pimpalgaon Baswant' },
  { key: 'tomato', name: 'Tomato', variety: 'Abhinav F1 Hybrid', season: 'rabi', areaAcres: 2.0, sowingDate: '2026-12-01', expectedHarvestDate: '2027-03-10', cultivationStatus: 'sown', location: 'South Plot', farmName: 'Pimpalgaon Baswant' },
  { key: 'soybean', name: 'Soybean', variety: 'JS-335', season: 'kharif', areaAcres: 4.0, sowingDate: '2026-06-20', expectedHarvestDate: '2026-10-15', cultivationStatus: 'harvested', location: 'River Side Plot', farmName: 'Pimpalgaon Baswant' },
  { key: 'watermelon', name: 'Watermelon', variety: 'Sugar Baby', season: 'zaid', areaAcres: 1.5, sowingDate: '2026-03-01', expectedHarvestDate: '2026-06-05', cultivationStatus: 'harvested', location: 'Back Field', farmName: 'Pimpalgaon Baswant' },
];

const TRANSACTIONS = [
  { crop: 'soybean', type: 'expense', categoryId: 'seeds', description: 'Soybean seeds JS-335 (40 kg)', amount: 4800, date: '2026-06-18' },
  { crop: 'soybean', type: 'expense', categoryId: 'fertilizers', description: 'DAP & Urea for soybean', amount: 6200, date: '2026-07-05' },
  { crop: 'soybean', type: 'expense', categoryId: 'pesticides', description: 'Pesticide spray (girdle beetle)', amount: 2900, date: '2026-07-26' },
  { crop: 'soybean', type: 'expense', categoryId: 'labour', description: 'Weeding & spraying labour', amount: 4200, date: '2026-08-12' },
  { crop: 'soybean', type: 'income', description: 'Soybean lot sale (12 qtl)', quantity: 12, unit: 'qtl', pricePerUnit: 4480, date: '2026-10-14', mandi: 'Yeola APMC' },
  { crop: 'watermelon', type: 'expense', categoryId: 'seeds', description: 'Watermelon hybrid seeds', amount: 2600, date: '2026-03-05' },
  { crop: 'watermelon', type: 'income', description: 'Watermelon sale (8 ton)', quantity: 8, unit: 'ton', pricePerUnit: 4500, date: '2026-06-08', mandi: 'Nashik APMC' },
  { crop: 'wheat', type: 'expense', categoryId: 'seeds', description: 'Wheat seed Lokwan (50 kg)', amount: 3500, date: '2026-11-10' },
  { crop: 'wheat', type: 'expense', categoryId: 'machinery', description: 'Tractor ploughing & sowing', amount: 3200, date: '2026-11-11' },
  { crop: 'wheat', type: 'expense', categoryId: 'fertilizers', description: 'DAP & Urea fertilizer (6 bags)', amount: 5400, date: '2026-12-18' },
  { crop: 'wheat', type: 'expense', categoryId: 'irrigation', description: 'Drip irrigation maintenance', amount: 1800, date: '2026-12-10' },
  { crop: 'onion', type: 'expense', categoryId: 'seeds', description: 'Onion seed N-53 (4 kg)', amount: 4200, date: '2026-10-22' },
  { crop: 'onion', type: 'expense', categoryId: 'labour', description: 'Transplanting & sorting labour', amount: 5200, date: '2026-11-08' },
  { crop: 'onion', type: 'expense', categoryId: 'transportation', description: 'Tractor transport to mandi', amount: 2800, date: '2026-12-11' },
  { crop: 'onion', type: 'income', description: 'Onion lot sale (14 qtl)', quantity: 14, unit: 'qtl', pricePerUnit: 2450, date: '2026-12-22', mandi: 'Lasalgaon APMC' },
  { crop: 'tomato', type: 'expense', categoryId: 'seeds', description: 'Certified hybrid tomato seeds', amount: 3150, date: '2026-12-05' },
  { crop: 'tomato', type: 'expense', categoryId: 'irrigation', description: 'Sprinkler irrigation setup', amount: 1500, date: '2026-12-14' },
];

const MANDI_RATES = [
  { mandi: 'Lasalgaon APMC', district: 'Nashik', state: 'Maharashtra', commodity: 'Onion', variety: 'Red Nashik', distanceKm: 22, minPrice: 2100, maxPrice: 2680, modalPrice: 2450, transportCostPerQtl: 85, updatedDate: '2026-12-25' },
  { mandi: 'Pimpalgaon APMC', district: 'Nashik', state: 'Maharashtra', commodity: 'Onion', variety: 'Red Nashik', distanceKm: 8, minPrice: 2050, maxPrice: 2590, modalPrice: 2380, transportCostPerQtl: 40, updatedDate: '2026-12-25' },
  { mandi: 'Nashik APMC', district: 'Nashik', state: 'Maharashtra', commodity: 'Tomato', variety: 'Hybrid', distanceKm: 28, minPrice: 1600, maxPrice: 2050, modalPrice: 1880, transportCostPerQtl: 95, updatedDate: '2026-12-24' },
  { mandi: 'Pimpalgaon APMC', district: 'Nashik', state: 'Maharashtra', commodity: 'Wheat', variety: 'Lokwan', distanceKm: 8, minPrice: 2480, maxPrice: 2740, modalPrice: 2620, transportCostPerQtl: 40, updatedDate: '2026-12-25' },
  { mandi: 'Yeola APMC', district: 'Nashik', state: 'Maharashtra', commodity: 'Soybean', variety: 'Yellow', distanceKm: 44, minPrice: 4300, maxPrice: 4650, modalPrice: 4510, transportCostPerQtl: 120, updatedDate: '2026-12-25' },
  { mandi: 'Jalgaon APMC', district: 'Jalgaon', state: 'Maharashtra', commodity: 'Cotton', variety: 'H-4', distanceKm: 185, minPrice: 6850, maxPrice: 7250, modalPrice: 7080, transportCostPerQtl: 240, updatedDate: '2026-12-24' },
];

const ALERTS = [
  { cropName: 'Onion', mandi: 'Lasalgaon APMC', condition: 'above', targetPrice: 2500 },
  { cropName: 'Wheat', mandi: 'Pimpalgaon APMC', condition: 'above', targetPrice: 2600 },
  { cropName: 'Tomato', mandi: 'Nashik APMC', condition: 'above', targetPrice: 2100 },
];

/** Populate the demonstration dataset for one user. */
async function seedForUser(userId) {
  const cropIds = {};
  for (const crop of CROPS) {
    const { key, ...payload } = crop;
    const created = await cropsService.create(userId, payload);
    cropIds[key] = created.id;
  }

  for (const tx of TRANSACTIONS) {
    const { crop, ...rest } = tx;
    await transactionsService.create(userId, { ...rest, cropId: cropIds[crop] });
  }

  for (const rate of MANDI_RATES) {
    await mandiService.seedDemonstration(userId, rate);
  }

  for (const alert of ALERTS) {
    await alertsService.create(userId, alert);
  }

  return { crops: CROPS.length, transactions: TRANSACTIONS.length, mandiRates: MANDI_RATES.length, alerts: ALERTS.length };
}

module.exports = { seedForUser, CROPS, TRANSACTIONS, MANDI_RATES, ALERTS };
