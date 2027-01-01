// Mandi market and price service.
//
// Mandi prices are market reference data: they are readable by every
// authenticated farmer, but a manually-entered price may only be edited or
// removed by the user who recorded it.
//
// The government price ingestion path is represented by this module's
// `ingestGovernmentPrice` boundary. Until a verified government source is
// connected the API never fabricates a live price: every row records its
// `source` and an `isDemonstration` flag so the client can label it honestly.

const { getRepositories } = require('../repositories');
const { newId } = require('../utils/ids');
const ApiError = require('../utils/ApiError');
const { toSafeNumber, roundCurrency } = require('../utils/numbers');
const finance = require('./financeService');
const notifications = require('./notificationsService');

const SOURCE_MANUAL = 'Manual entry';
const SOURCE_DEMONSTRATION = 'Demonstration data';

function monthKey(dateString) {
  const value = String(dateString || '');
  return value.length >= 7 ? value.slice(0, 7) : null;
}

/** Map a stored mandi_prices row to the API / client shape. */
function toApi(record) {
  if (!record) return null;
  const modal = toSafeNumber(record.modalPrice);
  return {
    id: record.id,
    mandiId: record.mandiId || null,
    mandi: record.mandiName || '',
    mandiName: record.mandiName || '',
    commodity: record.commodity || '',
    variety: record.variety || '',
    district: record.district || '',
    state: record.state || '',
    distanceKm: toSafeNumber(record.distanceKm),
    minPrice: toSafeNumber(record.minPrice) || Math.round(modal * 0.9),
    maxPrice: toSafeNumber(record.maxPrice) || Math.round(modal * 1.1),
    modalPrice: modal,
    transportCostPerQtl: toSafeNumber(record.transportCostPerQtl),
    netReturnPerQtl: finance.computeMandiNetReturn({
      modalPrice: modal,
      transportCostPerQtl: record.transportCostPerQtl,
    }),
    updatedDate: record.priceDate || null,
    priceDate: record.priceDate || null,
    source: record.source || SOURCE_MANUAL,
    isDemonstration: Boolean(record.isDemonstration),
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

/** Ensure a mandi_markets row exists for the market name/location. */
async function ensureMarket({ name, district, state }) {
  const { mandiMarkets } = getRepositories();
  const existing = await mandiMarkets.findOne({ name, district, state });
  if (existing) return existing;
  return mandiMarkets.insert({ id: newId(), name, district, state });
}

function normalizeInput(input = {}, existing = {}) {
  const merged = { ...existing, ...input };
  const modal = roundCurrency(toSafeNumber(merged.modalPrice));
  return {
    mandiName: String(merged.mandi ?? merged.mandiName ?? '').trim(),
    commodity: String(merged.commodity ?? '').trim(),
    variety: String(merged.variety ?? 'Local').trim() || 'Local',
    district: String(merged.district ?? '').trim(),
    state: String(merged.state ?? '').trim(),
    distanceKm: toSafeNumber(merged.distanceKm),
    modalPrice: modal,
    minPrice: roundCurrency(toSafeNumber(merged.minPrice) || Math.round(modal * 0.9)),
    maxPrice: roundCurrency(toSafeNumber(merged.maxPrice) || Math.round(modal * 1.1)),
    transportCostPerQtl: roundCurrency(toSafeNumber(merged.transportCostPerQtl)),
    priceDate: merged.updatedDate || merged.priceDate || new Date().toISOString().slice(0, 10),
  };
}

function applyFilters(rows, query = {}) {
  let result = rows;
  if (query.commodity) result = result.filter((row) => row.commodity === query.commodity);
  if (query.variety) result = result.filter((row) => row.variety === query.variety);
  if (query.district) result = result.filter((row) => row.district === query.district);
  if (query.state) result = result.filter((row) => row.state === query.state);
  if (query.mandiId) result = result.filter((row) => row.mandiId === query.mandiId);
  if (query.minPrice !== undefined) result = result.filter((row) => row.modalPrice >= query.minPrice);
  if (query.maxPrice !== undefined) result = result.filter((row) => row.modalPrice <= query.maxPrice);
  if (query.from) result = result.filter((row) => (row.updatedDate || '') >= query.from);
  if (query.to) result = result.filter((row) => (row.updatedDate || '') <= query.to);
  if (query.search) {
    const needle = String(query.search).toLowerCase();
    result = result.filter(
      (row) => row.mandi.toLowerCase().includes(needle)
        || row.commodity.toLowerCase().includes(needle)
        || row.variety.toLowerCase().includes(needle),
    );
  }
  return result;
}

function sortRates(rows, { sortBy = 'updatedDate', direction = 'desc' } = {}) {
  const dir = direction === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const left = a[sortBy] ?? '';
    const right = b[sortBy] ?? '';
    if (left === right) return 0;
    return (left > right ? 1 : -1) * dir;
  });
}

/** All mandi rates visible to the user (shared market data + own entries). */
async function list(userId, query = {}) {
  const { mandiPrices } = getRepositories();
  const rows = (await mandiPrices.list({}, { orderBy: 'priceDate', direction: 'desc' })).map(toApi);
  const filtered = applyFilters(rows, query);
  return sortRates(filtered, { sortBy: query.sortBy || 'updatedDate', direction: query.direction || 'desc' });
}

async function get(userId, rateId) {
  const { mandiPrices } = getRepositories();
  const record = await mandiPrices.findById(rateId);
  if (!record) throw ApiError.notFound('Mandi price not found.');
  return toApi(record);
}

async function create(userId, payload) {
  const { mandiPrices } = getRepositories();
  const normalized = normalizeInput(payload);
  if (!normalized.mandiName) throw ApiError.badRequest('Mandi name is required.', { field: 'mandi' });
  if (!normalized.commodity) throw ApiError.badRequest('Commodity is required.', { field: 'commodity' });

  const market = await ensureMarket({
    name: normalized.mandiName,
    district: normalized.district,
    state: normalized.state,
  });

  const created = await mandiPrices.insert({
    id: newId(),
    mandiId: market.id,
    recordedByUserId: userId,
    source: SOURCE_MANUAL,
    isDemonstration: false,
    ...normalized,
  });
  await evaluateAlertsForCommodity(created.commodity);
  return toApi(created);
}

async function update(userId, rateId, patch) {
  const { mandiPrices } = getRepositories();
  const existing = await mandiPrices.findById(rateId);
  if (!existing) throw ApiError.notFound('Mandi price not found.');
  // Government-ingested rows have recordedByUserId = null; they are not
  // owned by any user and cannot be edited through the user API.
  if (!existing.recordedByUserId || existing.recordedByUserId !== userId) {
    throw ApiError.forbidden('Only the user who recorded this price may edit it.');
  }

  const normalized = normalizeInput(patch, { ...existing, mandi: existing.mandiName });
  const market = await ensureMarket({
    name: normalized.mandiName,
    district: normalized.district,
    state: normalized.state,
  });
  const updated = await mandiPrices.update(rateId, { ...normalized, mandiId: market.id });
  await evaluateAlertsForCommodity(updated.commodity);
  return toApi(updated);
}

async function remove(userId, rateId) {
  const { mandiPrices } = getRepositories();
  const existing = await mandiPrices.findById(rateId);
  if (!existing) throw ApiError.notFound('Mandi price not found.');
  // Government-ingested rows have recordedByUserId = null; they are not
  // owned by any user and cannot be deleted through the user API.
  if (!existing.recordedByUserId || existing.recordedByUserId !== userId) {
    throw ApiError.forbidden('Only the user who recorded this price may remove it.');
  }
  await mandiPrices.remove(rateId);
  return { deleted: true };
}

/**
 * Monthly modal-price history per commodity, derived from the prices actually
 * stored for that commodity. Returns an empty list when nothing has been
 * recorded (the client shows an explicit "no data" state).
 */
async function history(userId, { commodity } = {}) {
  const { mandiPrices } = getRepositories();
  const rows = (await mandiPrices.list({}, { orderBy: 'priceDate', direction: 'asc' })).map(toApi);
  const scoped = commodity ? rows.filter((row) => row.commodity === commodity) : rows;

  const buckets = new Map();
  for (const row of scoped) {
    const key = monthKey(row.updatedDate);
    if (!key) continue;
    const composite = `${row.commodity}::${key}`;
    const bucket = buckets.get(composite) || { id: composite, commodity: row.commodity, monthKey: key, total: 0, count: 0 };
    bucket.total += toSafeNumber(row.modalPrice);
    bucket.count += 1;
    buckets.set(composite, bucket);
  }

  return [...buckets.values()]
    .map((bucket) => ({
      id: bucket.id,
      commodity: bucket.commodity,
      monthKey: bucket.monthKey,
      modalPrice: roundCurrency(bucket.total / bucket.count),
      sampleCount: bucket.count,
    }))
    .sort((a, b) => a.monthKey.localeCompare(b.monthKey));
}

/** Compare modal prices for a commodity across mandis. */
async function compare(userId, query = {}) {
  const rows = await list(userId, query);
  const commodity = query.commodity || rows[0]?.commodity || null;
  const scoped = commodity ? rows.filter((row) => row.commodity === commodity) : rows;
  if (!scoped.length) {
    return { commodity, variety: query.variety || null, count: 0, best: null, prices: [], unavailable: true };
  }
  const sorted = [...scoped].sort((a, b) => b.netReturnPerQtl - a.netReturnPerQtl);
  return {
    commodity,
    variety: query.variety || null,
    count: sorted.length,
    minModalPrice: roundCurrency(Math.min(...sorted.map((row) => row.modalPrice))),
    maxModalPrice: roundCurrency(Math.max(...sorted.map((row) => row.modalPrice))),
    best: sorted[0],
    prices: sorted,
  };
}

/**
 * Ingestion boundary for a verified government price source.
 *
 * Not wired to any live feed. A future job may call this with verified rows;
 * records must carry their real `source` and a government update timestamp.
 * Rows ingested here are marked `isDemonstration: false` only when the caller
 * supplies `verified: true` from a trusted process.
 */
async function ingestGovernmentPrice(rows = [], { verified = false, source = 'Government source' } = {}) {
  if (!verified) {
    throw ApiError.forbidden('Government price ingestion requires a verified source process.');
  }
  const { mandiPrices } = getRepositories();
  const created = [];
  for (const row of rows) {
    const normalized = normalizeInput(row);
    const market = await ensureMarket({
      name: normalized.mandiName,
      district: normalized.district,
      state: normalized.state,
    });
    created.push(await mandiPrices.insert({
      id: newId(),
      mandiId: market.id,
      recordedByUserId: null,
      source,
      isDemonstration: false,
      ...normalized,
    }));
  }
  return created.map(toApi);
}

/** List known mandi markets. */
async function listMarkets(query = {}) {
  const { mandiMarkets } = getRepositories();
  let rows = await mandiMarkets.list({}, { orderBy: 'name', direction: 'asc' });
  if (query.district) rows = rows.filter((row) => row.district === query.district);
  if (query.state) rows = rows.filter((row) => row.state === query.state);
  if (query.search) {
    const needle = String(query.search).toLowerCase();
    rows = rows.filter((row) => row.name.toLowerCase().includes(needle));
  }
  return rows;
}

async function getMarket(userId, mandiId) {
  const { mandiMarkets } = getRepositories();
  const market = await mandiMarkets.findById(mandiId);
  if (!market) throw ApiError.notFound('Mandi market not found.');
  return market;
}

/** Re-evaluate the current user's alerts against the newest commodity price. */
async function evaluateAlertsForCommodity(commodity) {
  try {
    const { priceAlerts } = getRepositories();
    const alerts = await priceAlerts.list({ enabled: true });
    const matching = alerts.filter((alert) => alert.cropName === commodity);
    for (const alert of matching) {
      await notifications.evaluateAlert(alert);
    }
  } catch (error) {
    // Alert evaluation must never break the price write that triggered it.
    return null;
  }
}

module.exports = {
  list,
  get,
  create,
  update,
  remove,
  history,
  compare,
  listMarkets,
  getMarket,
  ingestGovernmentPrice,
  evaluateAlertsForCommodity,
  toApi,
  SOURCE_MANUAL,
  SOURCE_DEMONSTRATION,
  // Exposed so seeding tools can create clearly-labelled demonstration rows.
  seedDemonstration: async (userId, payload) => {
    const { mandiPrices } = getRepositories();
    const normalized = normalizeInput(payload);
    const market = await ensureMarket({
      name: normalized.mandiName,
      district: normalized.district,
      state: normalized.state,
    });
    const created = await mandiPrices.insert({
      id: newId(),
      mandiId: market.id,
      recordedByUserId: userId,
      source: SOURCE_DEMONSTRATION,
      isDemonstration: true,
      ...normalized,
    });
    return toApi(created);
  },
};
