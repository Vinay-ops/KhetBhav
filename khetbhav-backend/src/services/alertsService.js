// Price alerts domain service.
//
// Alerts are owned per user. Creating or editing an alert immediately
// re-evaluates it against the latest recorded market price; the evaluation
// and any resulting in-app notification live in notificationsService.
//
// No push provider is wired: the API never reports a push as delivered.

const { getRepositories } = require('../repositories');
const { newId } = require('../utils/ids');
const ApiError = require('../utils/ApiError');
const { toSafeNumber, roundCurrency } = require('../utils/numbers');
const { ALERT_CONDITIONS } = require('../constants');
const notifications = require('./notificationsService');

function toApi(record) {
  if (!record) return null;
  return {
    id: record.id,
    cropName: record.cropName || '',
    mandi: record.mandi || '',
    condition: record.condition === 'below' ? 'below' : 'above',
    targetPrice: roundCurrency(record.targetPrice),
    currentPrice: roundCurrency(record.currentPrice),
    enabled: record.enabled !== false,
    lastTriggeredAt: record.lastTriggeredAt || null,
    lastTriggeredPrice: record.lastTriggeredPrice != null ? roundCurrency(record.lastTriggeredPrice) : null,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

function normalize(input = {}, existing = {}) {
  const merged = { ...existing, ...input };
  const condition = ALERT_CONDITIONS.includes(merged.condition) ? merged.condition : 'above';
  return {
    cropName: String(merged.cropName ?? '').trim(),
    mandi: String(merged.mandi ?? '').trim(),
    condition,
    targetPrice: roundCurrency(toSafeNumber(merged.targetPrice)),
    currentPrice: roundCurrency(toSafeNumber(merged.currentPrice)),
    enabled: merged.enabled !== undefined ? Boolean(merged.enabled) : true,
  };
}

/**
 * List alerts. Enabled alerts are re-evaluated against current market data
 * first so `currentPrice` and trigger state stay truthful.
 */
async function list(userId, query = {}) {
  await notifications.evaluateUserAlerts(userId);
  const { priceAlerts } = getRepositories();
  let rows = await priceAlerts.list({ userId }, { orderBy: 'createdAt', direction: 'desc' });
  if (query.enabled !== undefined) {
    const wanted = query.enabled !== false && query.enabled !== 'false';
    rows = rows.filter((row) => Boolean(row.enabled) === wanted);
  }
  if (query.cropName) rows = rows.filter((row) => row.cropName === query.cropName);
  return rows.map(toApi);
}

async function get(userId, alertId) {
  const { priceAlerts } = getRepositories();
  const record = await priceAlerts.findById(alertId);
  if (!record || record.userId !== userId) throw ApiError.notFound('Price alert not found.');
  return toApi(record);
}

async function create(userId, payload) {
  const { priceAlerts } = getRepositories();
  const normalized = normalize(payload);
  if (!normalized.cropName) throw ApiError.badRequest('A commodity is required.', { field: 'cropName' });
  if (normalized.targetPrice <= 0) throw ApiError.badRequest('A target price greater than zero is required.', { field: 'targetPrice' });

  const created = await priceAlerts.insert({
    id: newId(),
    userId,
    ...normalized,
    lastTriggeredAt: null,
    lastTriggeredPrice: null,
  });
  const evaluated = await notifications.evaluateAlert(created);
  return toApi(evaluated || created);
}

async function update(userId, alertId, patch) {
  const { priceAlerts } = getRepositories();
  const existing = await priceAlerts.findById(alertId);
  if (!existing || existing.userId !== userId) throw ApiError.notFound('Price alert not found.');

  const normalized = normalize(patch, existing);
  const updated = await priceAlerts.update(alertId, normalized, { userId });

  // Re-check immediately if the alert is still enabled.
  if (updated.enabled) {
    const evaluated = await notifications.evaluateAlert(updated);
    return toApi(evaluated || updated);
  }
  return toApi(updated);
}

async function remove(userId, alertId) {
  const { priceAlerts } = getRepositories();
  const existing = await priceAlerts.findById(alertId);
  if (!existing || existing.userId !== userId) throw ApiError.notFound('Price alert not found.');
  await priceAlerts.remove(alertId, { userId });
  return { deleted: true };
}

async function history(userId) {
  return notifications.history(userId);
}

module.exports = { list, get, create, update, remove, history, toApi };
