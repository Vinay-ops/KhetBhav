// Notification service.
//
// Owns notification records and the alert-trigger evaluation that produces
// them. Delivery (in-app list, future push) is expressed as an interface only:
// no push provider is wired, so the API never claims a push was delivered.
//
// In-app notifications are persisted and returned by the API. Push delivery is
// a documented no-op until Firebase Cloud Messaging is configured and tested.

const { getRepositories } = require('../repositories');
const { newId } = require('../utils/ids');
const ApiError = require('../utils/ApiError');
const { toSafeNumber } = require('../utils/numbers');
const { NOTIFICATION_TYPES } = require('../constants');

const { PRICE_ALERT_TRIGGERED } = NOTIFICATION_TYPES;

function nowIso() {
  return new Date().toISOString();
}

/** Latest modal price recorded for a commodity at a given mandi, if any. */
async function latestPriceFor(commodity, mandiName) {
  const { mandiPrices } = getRepositories();
  const rows = await mandiPrices.list({ commodity }, { orderBy: 'priceDate', direction: 'desc' });
  const scoped = mandiName
    ? rows.filter((row) => row.mandiName === mandiName)
    : rows;
  const row = scoped[0];
  return row ? { modalPrice: toSafeNumber(row.modalPrice), priceDate: row.priceDate || null } : null;
}

async function create(userId, { type, title, body = '', payload = null, alertId = null, status = 'unread' }) {
  const { notifications } = getRepositories();
  return notifications.insert({
    id: newId(),
    userId,
    alertId,
    type,
    title,
    body,
    payload,
    status,
  });
}

async function list(userId) {
  const { notifications: repo } = getRepositories();
  return repo.list({ userId }, { orderBy: 'createdAt', direction: 'desc' });
}

async function markRead(userId, notificationId) {
  const { notifications: repo } = getRepositories();
  const existing = await repo.findById(notificationId);
  if (!existing || existing.userId !== userId) throw ApiError.notFound('Notification not found.');
  return repo.update(notificationId, { status: 'read' }, { userId });
}

/**
 * True when the alert condition is met by the given price.
 * `above`: price >= target. `below`: price <= target.
 */
function isTriggered(condition, currentPrice, targetPrice) {
  const current = toSafeNumber(currentPrice);
  const target = toSafeNumber(targetPrice);
  if (target <= 0) return false;
  return condition === 'below' ? current <= target : current >= target;
}

/**
 * Evaluate a single alert against current market data, updating its `currentPrice`
 * and, when triggered, recording the trigger and creating an in-app notification.
 */
async function evaluateAlert(alert) {
  const { priceAlerts } = getRepositories();
  const price = await latestPriceFor(alert.cropName, alert.mandi);
  const currentPrice = price ? price.modalPrice : toSafeNumber(alert.currentPrice);
  const triggered = isTriggered(alert.condition, currentPrice, alert.targetPrice);

  const patch = { currentPrice };
  if (triggered) {
    patch.lastTriggeredAt = nowIso();
    patch.lastTriggeredPrice = currentPrice;
  }
  const updated = await priceAlerts.update(alert.id, patch);
  if (!updated) return null;

  if (triggered) {
    const prefs = await getPreferencesSafe(alert.userId);
    if (prefs.notifyPriceAlerts) {
      await create(alert.userId, {
        type: PRICE_ALERT_TRIGGERED,
        alertId: alert.id,
        title: `${alert.cropName} price alert triggered`,
        body: `${alert.cropName} at ${alert.mandi || 'the market'} reached ₹${currentPrice} (target ₹${toSafeNumber(alert.targetPrice)}).`,
        payload: {
          cropName: alert.cropName,
          mandi: alert.mandi,
          condition: alert.condition,
          targetPrice: toSafeNumber(alert.targetPrice),
          currentPrice,
        },
      });
    }
  }
  return updated;
}

/** Evaluate a user's enabled alerts (used by the alerts list endpoint). */
async function evaluateUserAlerts(userId) {
  const { priceAlerts } = getRepositories();
  const alerts = await priceAlerts.list({ userId, enabled: true });
  for (const alert of alerts) {
    await evaluateAlert(alert);
  }
}

/** Trigger history for the user's alerts, newest first. */
async function history(userId) {
  const { priceAlerts } = getRepositories();
  const rows = await priceAlerts.list({ userId }, { orderBy: 'lastTriggeredAt', direction: 'desc' });
  return rows
    .filter((row) => row.lastTriggeredAt)
    .map((row) => ({
      id: `h-${row.id}`,
      alertId: row.id,
      cropName: row.cropName,
      mandi: row.mandi,
      condition: row.condition,
      targetPrice: toSafeNumber(row.targetPrice),
      triggeredPrice: toSafeNumber(row.lastTriggeredPrice),
      triggeredAt: row.lastTriggeredAt,
    }));
}

async function getPreferencesSafe(userId) {
  const { preferences } = getRepositories();
  const prefs = await preferences.findById(userId);
  return {
    notifyPriceAlerts: prefs ? prefs.notifyPriceAlerts !== false : true,
  };
}

/**
 * Push delivery interface. Returns a `delivered: false` result until Firebase
 * Cloud Messaging is configured and verified - callers must not present this
 * as a delivered notification.
 */
async function sendPush(userId, notification) {
  return {
    delivered: false,
    reason: 'push-provider-not-configured',
    userId,
    notificationId: notification?.id || null,
  };
}

module.exports = {
  create,
  list,
  markRead,
  history,
  evaluateAlert,
  evaluateUserAlerts,
  latestPriceFor,
  isTriggered,
  sendPush,
  PRICE_ALERT_TRIGGERED,
};
