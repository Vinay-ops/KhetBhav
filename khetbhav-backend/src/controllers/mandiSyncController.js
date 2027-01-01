// Mandi sync controller.
//
// POST /api/mandi/sync — manually trigger a price synchronisation.
// GET  /api/mandi/sync/status — return the most-recent sync log entry.
//
// Both endpoints require authentication. The sync trigger also requires that
// the authenticated user has the admin role flag set in their user record.
// Until a role column is added to the users table, admin access is gated on
// the MANDI_SYNC_ADMIN_SECRET environment variable: the request must supply
// the correct value in the X-Admin-Secret header.
//
// This design ensures:
//   - Unauthenticated requests are rejected before any admin check.
//   - Only explicitly authorized users can trigger expensive API calls.
//   - The admin secret is a Cloudflare Worker secret, never exposed in code.
//   - No arbitrary external URLs are accepted.

const { syncMandiPrices, getLastSync } = require('../services/mandiSyncService');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { sendData } = require('../utils/http');
const config = require('../config/environment');

/**
 * Gate: requires the X-Admin-Secret header to match MANDI_SYNC_ADMIN_SECRET.
 * If the secret is not configured in the environment, the endpoint is disabled.
 * Reads the secret lazily at request time so it works when the env variable
 * is set after the module is first loaded (e.g. in tests).
 */
function requireAdminSecret(req) {
  const adminSecret = process.env.MANDI_SYNC_ADMIN_SECRET || config.mandiSync?.adminSecret || '';
  if (!adminSecret) {
    throw ApiError.forbidden(
      'The manual sync endpoint is not enabled on this deployment. Set MANDI_SYNC_ADMIN_SECRET.',
    );
  }
  const supplied = req.headers['x-admin-secret'] || '';
  if (supplied !== adminSecret) {
    throw ApiError.forbidden('Invalid admin secret.');
  }
}

/** POST /api/mandi/sync */
const triggerSync = asyncHandler(async (req, res) => {
  requireAdminSecret(req);

  const dryRun = String(req.query.dryRun || req.body?.dryRun || '').toLowerCase() === 'true';

  const result = await syncMandiPrices({ dryRun });
  return sendData(res, result);
});

/** GET /api/mandi/sync/status */
const syncStatus = asyncHandler(async (req, res) => {
  requireAdminSecret(req);

  const lastSync = await getLastSync();
  return sendData(res, {
    lastSync: lastSync || null,
    configured: Boolean(config.mandiSync?.apiKey),
    resourceId: config.mandiSync?.resourceId || '9ef84268-d588-465a-a308-a864a43d0070',
    provider: 'data.gov.in',
    providerUrl:
      'https://data.gov.in/resource/current-daily-price-various-commodities-various-markets-mandi',
    cronSchedule: config.mandiSync?.cronSchedule || '0 6 * * *',
    filterStates: config.mandiSync?.filterState
      ? config.mandiSync.filterState.split(',').map((s) => s.trim()).filter(Boolean)
      : ['Maharashtra'],
  });
});

module.exports = { triggerSync, syncStatus };
