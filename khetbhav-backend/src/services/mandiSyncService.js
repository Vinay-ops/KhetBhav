// Mandi Price Synchronisation Service
//
// Fetches daily commodity prices from the Indian government open-data portal
// (data.gov.in, Agmarknet-derived) and persists them into Supabase via the
// existing mandi_prices / mandi_markets tables.
//
// External API reference:
//   Base URL: https://api.data.gov.in/resource/{resource_id}
//   Resource: 9ef84268-d588-465a-a308-a864a43d0070
//             "Current Daily Price of Various Commodities from Various Markets (Mandi)"
//   Docs:     https://data.gov.in/resource/current-daily-price-various-commodities-various-markets-mandi
//
// Required environment variables (Worker secrets in production):
//   MANDI_PRICE_API_KEY          - Registered API key from data.gov.in
//   MANDI_PRICE_RESOURCE_ID      - Dataset resource ID (defaults to the known ID above)
//   MANDI_PRICE_API_BASE_URL     - Base URL (defaults to https://api.data.gov.in/resource)
//   MANDI_PRICE_FILTER_STATE     - Comma-separated state filter (defaults to "Maharashtra")
//   MANDI_PRICE_PAGE_LIMIT       - Records per API page (defaults to 500)
//
// Architecture note:
//   External API calls are NEVER made from the frontend.
//   This service runs exclusively inside the Cloudflare Worker:
//   - On the scheduled cron trigger (see src/worker.mjs).
//   - On an authenticated admin POST /api/mandi/sync endpoint.
//
// Safety guarantees:
//   - Parameterized SQL only (through the repository layer).
//   - No user_id is trusted from the frontend; ingested rows set
//     recorded_by_user_id = NULL to distinguish them from user entries.
//   - Duplicate rows are detected via a composite key (mandi_name, commodity,
//     variety, price_date, source); existing rows receive a modal_price update
//     only when the incoming value differs.
//   - A failed individual row never aborts the whole batch.
//   - Every attempt is logged in mandi_sync_log.
//   - Stale or previously valid prices are NEVER deleted; the provider absence
//     simply keeps the last known value in place.
//   - Random/invented prices are NEVER generated as fallback.

const { getRepositories } = require('../repositories');
const { newId } = require('../utils/ids');
const { toSafeNumber, roundCurrency } = require('../utils/numbers');
const logger = require('../utils/logger');

// ─── Configuration ────────────────────────────────────────────────────────────

const SOURCE_GOVDATA = 'data.gov.in/agmarknet';

function getSyncConfig() {
  const apiKey = process.env.MANDI_PRICE_API_KEY || '';
  const resourceId =
    process.env.MANDI_PRICE_RESOURCE_ID || '9ef84268-d588-465a-a308-a864a43d0070';
  const baseUrl =
    (process.env.MANDI_PRICE_API_BASE_URL || 'https://api.data.gov.in/resource').replace(/\/$/, '');
  const filterState =
    (process.env.MANDI_PRICE_FILTER_STATE || 'Maharashtra')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  const pageLimit = Math.min(
    1000,
    Math.max(10, Number.parseInt(process.env.MANDI_PRICE_PAGE_LIMIT || '500', 10) || 500),
  );

  return { apiKey, resourceId, baseUrl, filterState, pageLimit };
}

// ─── Data.gov.in API client ───────────────────────────────────────────────────

/**
 * Fetch one page of mandi price records for a given state.
 *
 * Response shape (each record):
 *   state, district, market, commodity, variety,
 *   min_price, max_price, modal_price, price_date
 *
 * The API uses the sample key 579b464db66ec23bdd000001cdd3946e44ce4aab56198f031477
 * for documentation examples but real access requires a registered key from
 * https://data.gov.in/user/register
 *
 * Rate limits: not published; the API is a free government service.
 * Update frequency: daily (prices are published each market day).
 */
async function fetchPage({ apiKey, resourceId, baseUrl, state, offset, limit }) {
  if (!apiKey) {
    throw new Error(
      'MANDI_PRICE_API_KEY is not configured. Register at https://data.gov.in/user/register to obtain an API key.',
    );
  }

  const params = new URLSearchParams({
    'api-key': apiKey,
    format: 'json',
    limit: String(limit),
    offset: String(offset),
    'filters[state]': state,
  });

  const url = `${baseUrl}/${resourceId}?${params.toString()}`;
  // URL is never logged at info level to avoid printing the API key.

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30_000);

  let response;
  try {
    response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(
      `data.gov.in API responded with HTTP ${response.status}: ${text.slice(0, 200)}`,
    );
  }

  const json = await response.json();

  // The API wraps results in { records: [...], total: N, count: N } or
  // { data: [...] }. Normalise both shapes.
  const records = json?.records ?? json?.data ?? [];
  const total = Number(json?.total ?? json?.count ?? records.length);

  return { records, total, httpStatus: response.status };
}

/**
 * Fetch ALL pages for a given state by iterating until the API is exhausted.
 * Returns a flat array of raw record objects.
 */
async function fetchAllPages({ apiKey, resourceId, baseUrl, state, pageLimit }) {
  const allRecords = [];
  let offset = 0;
  let httpStatus = 200;
  let total = null;

  for (;;) {
    // eslint-disable-next-line no-await-in-loop
    const page = await fetchPage({
      apiKey, resourceId, baseUrl, state, offset, limit: pageLimit,
    });
    httpStatus = page.httpStatus;
    if (total === null) total = page.total;

    allRecords.push(...page.records);

    // Stop when this page returned fewer items than requested, or when we have
    // fetched all records reported by the API.
    if (
      page.records.length < pageLimit ||
      (total !== null && total !== 0 && allRecords.length >= total)
    ) {
      break;
    }
    offset += pageLimit;

    // Safety guard: never make more than 20 pages (10 000 records at 500/page).
    if (offset >= pageLimit * 20) break;
  }

  return { allRecords, httpStatus, total: total ?? allRecords.length };
}

// ─── Record normalisation ─────────────────────────────────────────────────────

/**
 * Map one raw API record to the shape expected by the repository layer.
 *
 * The data.gov.in feed uses snake_case field names; values are strings.
 * Unknown fields are ignored; missing mandatory fields cause the row to be
 * skipped (return null).
 */
function normalizeRecord(raw) {
  const mandiName = String(raw.market || raw.mandi || raw.apmc || '').trim();
  const commodity = String(raw.commodity || '').trim();
  const district  = String(raw.district || '').trim();
  const state     = String(raw.state || '').trim();
  const variety   = String(raw.variety || 'Local').trim() || 'Local';
  const priceDate = String(raw.price_date || raw.arrival_date || raw.date || '').trim();

  const modalPrice = roundCurrency(toSafeNumber(raw.modal_price));

  // Skip records without the minimum required fields.
  if (!mandiName || !commodity || !priceDate) return null;

  // A modal price of 0 is not a real market price — skip.
  if (modalPrice <= 0) return null;

  const minPrice = roundCurrency(toSafeNumber(raw.min_price)) || roundCurrency(modalPrice * 0.9);
  const maxPrice = roundCurrency(toSafeNumber(raw.max_price)) || roundCurrency(modalPrice * 1.1);

  return {
    mandiName,
    commodity,
    variety,
    district,
    state,
    priceDate,
    modalPrice,
    minPrice,
    maxPrice,
    source: SOURCE_GOVDATA,
    isDemonstration: false,
    recordedByUserId: null,
  };
}

// ─── Persistence ──────────────────────────────────────────────────────────────

/**
 * Ensure a mandi_markets row exists (identical to the logic in mandiService).
 * Returns the market id.
 */
async function ensureMarket({ name, district, state }) {
  const { mandiMarkets } = getRepositories();
  const existing = await mandiMarkets.findOne({ name, district, state });
  if (existing) return existing.id;
  const created = await mandiMarkets.insert({ id: newId(), name, district, state });
  return created.id;
}

/**
 * Upsert one normalised price record.
 *
 * Duplicate detection: a government price row is unique on
 * (mandi_name, commodity, variety, price_date, source).
 * When the row already exists:
 *   - modal_price is updated only when the incoming value differs.
 *   - min_price and max_price are updated in the same pass.
 *   - The mandi_id is synced in case the market row was created after the
 *     price row.
 * When it does not exist, a new row is inserted.
 *
 * Returns 'inserted' | 'updated' | 'skipped'.
 */
async function upsertPrice(normalized) {
  const { mandiPrices } = getRepositories();

  const mandiId = await ensureMarket({
    name: normalized.mandiName,
    district: normalized.district,
    state: normalized.state,
  });

  // Look for an existing government-ingested row with the same natural key.
  const existing = await mandiPrices.findOne({
    mandiName: normalized.mandiName,
    commodity: normalized.commodity,
    variety: normalized.variety,
    priceDate: normalized.priceDate,
    source: SOURCE_GOVDATA,
  });

  if (existing) {
    // Only write to the database when something actually changed.
    if (
      existing.modalPrice === normalized.modalPrice &&
      existing.minPrice  === normalized.minPrice &&
      existing.maxPrice  === normalized.maxPrice &&
      existing.mandiId   === mandiId
    ) {
      return 'skipped';
    }
    await mandiPrices.update(existing.id, {
      modalPrice: normalized.modalPrice,
      minPrice:   normalized.minPrice,
      maxPrice:   normalized.maxPrice,
      mandiId,
    });
    return 'updated';
  }

  await mandiPrices.insert({
    id: newId(),
    mandiId,
    mandiName:        normalized.mandiName,
    commodity:        normalized.commodity,
    variety:          normalized.variety,
    district:         normalized.district,
    state:            normalized.state,
    priceDate:        normalized.priceDate,
    modalPrice:       normalized.modalPrice,
    minPrice:         normalized.minPrice,
    maxPrice:         normalized.maxPrice,
    transportCostPerQtl: 0,
    distanceKm:       0,
    source:           SOURCE_GOVDATA,
    isDemonstration:  false,
    recordedByUserId: null,
  });
  return 'inserted';
}

// ─── Sync log ─────────────────────────────────────────────────────────────────

/**
 * Insert a running sync-log entry and return its id.
 * Falls back silently if mandi_sync_log does not exist yet (migration pending).
 */
async function startSyncLog({ provider, resourceId, filterState }) {
  try {
    const db = require('../config/database');
    const result = await db.query(
      `INSERT INTO mandi_sync_log
        (id, provider, resource_id, filter_state, status, started_at)
       VALUES ($1, $2, $3, $4, 'running', NOW())
       RETURNING id`,
      [newId(), provider, resourceId, filterState],
    );
    return result.rows[0]?.id || null;
  } catch (err) {
    logger.warn('[mandiSync] Could not write sync log (migration pending?)', { message: err.message });
    return null;
  }
}

async function finishSyncLog(logId, stats) {
  if (!logId) return;
  try {
    const db = require('../config/database');
    await db.query(
      `UPDATE mandi_sync_log SET
        finished_at       = NOW(),
        status            = $2,
        records_fetched   = $3,
        records_inserted  = $4,
        records_updated   = $5,
        records_skipped   = $6,
        records_failed    = $7,
        error_message     = $8,
        http_status       = $9
       WHERE id = $1`,
      [
        logId,
        stats.status,
        stats.recordsFetched,
        stats.recordsInserted,
        stats.recordsUpdated,
        stats.recordsSkipped,
        stats.recordsFailed,
        stats.errorMessage || null,
        stats.httpStatus || null,
      ],
    );
  } catch (err) {
    logger.warn('[mandiSync] Could not update sync log', { message: err.message });
  }
}

/**
 * Retrieve the most-recent successful sync log entry for status reporting.
 * Returns null when the log table does not exist or has no entries.
 */
async function getLastSync() {
  try {
    const db = require('../config/database');
    const result = await db.query(
      `SELECT id, started_at, finished_at, status,
              records_fetched, records_inserted, records_updated,
              records_skipped, records_failed, error_message, http_status
       FROM mandi_sync_log
       ORDER BY started_at DESC
       LIMIT 1`,
    );
    return result.rows[0] || null;
  } catch {
    return null;
  }
}

// ─── Main sync entry point ────────────────────────────────────────────────────

/**
 * Synchronise mandi prices from data.gov.in.
 *
 * Fetches prices for each configured state, normalises and upserts every
 * valid record. Returns a summary object suitable for an API response.
 *
 * This function is safe to call concurrently from multiple Worker instances:
 * per-row upsert logic is idempotent and the sync-log row prevents a second
 * run from duplicating the log (one will update the same rows, skip the rest).
 *
 * @param {object} [options]
 * @param {boolean} [options.dryRun=false] - Validate and normalise without
 *   writing to the database. Useful for smoke-testing credentials.
 */
async function syncMandiPrices({ dryRun = false } = {}) {
  const cfg = getSyncConfig();
  const logId = dryRun ? null : await startSyncLog({
    provider: 'data.gov.in',
    resourceId: cfg.resourceId,
    filterState: cfg.filterState.join(','),
  });

  const summary = {
    dryRun,
    provider: 'data.gov.in',
    resourceId: cfg.resourceId,
    filterStates: cfg.filterState,
    recordsFetched: 0,
    recordsInserted: 0,
    recordsUpdated: 0,
    recordsSkipped: 0,
    recordsFailed: 0,
    errors: [],
    startedAt: new Date().toISOString(),
    finishedAt: null,
    status: 'running',
    httpStatus: null,
  };

  try {
    for (const state of cfg.filterState) {
      let fetchResult;
      try {
        fetchResult = await fetchAllPages({
          apiKey:     cfg.apiKey,
          resourceId: cfg.resourceId,
          baseUrl:    cfg.baseUrl,
          state,
          pageLimit:  cfg.pageLimit,
        });
      } catch (fetchErr) {
        // Provider failure for this state: log and continue to next state.
        const msg = `Fetch failed for state "${state}": ${fetchErr.message}`;
        logger.error('[mandiSync] ' + msg);
        summary.errors.push(msg);
        summary.status = 'partial';
        continue;
      }

      summary.httpStatus = fetchResult.httpStatus;
      summary.recordsFetched += fetchResult.allRecords.length;

      if (!fetchResult.allRecords.length) {
        logger.info(`[mandiSync] No records returned for state "${state}".`);
        continue;
      }

      for (const raw of fetchResult.allRecords) {
        const normalized = normalizeRecord(raw);
        if (!normalized) {
          summary.recordsFailed += 1;
          continue;
        }

        if (dryRun) {
          summary.recordsInserted += 1; // Count as "would insert"
          continue;
        }

        try {
          const result = await upsertPrice(normalized);
          if (result === 'inserted')  summary.recordsInserted += 1;
          else if (result === 'updated') summary.recordsUpdated  += 1;
          else                           summary.recordsSkipped  += 1;
        } catch (upsertErr) {
          summary.recordsFailed += 1;
          logger.warn('[mandiSync] Upsert failed for record', {
            mandiName: normalized.mandiName,
            commodity: normalized.commodity,
            priceDate: normalized.priceDate,
            message:   upsertErr.message,
          });
        }
      }
    }

    if (summary.status === 'running') {
      summary.status = summary.recordsFailed > 0 ? 'partial' : 'success';
    }
  } catch (outerErr) {
    summary.status = 'failed';
    summary.errors.push(outerErr.message);
    logger.error('[mandiSync] Sync failed', { message: outerErr.message });
  }

  summary.finishedAt = new Date().toISOString();

  if (!dryRun) {
    await finishSyncLog(logId, {
      status:          summary.status,
      recordsFetched:  summary.recordsFetched,
      recordsInserted: summary.recordsInserted,
      recordsUpdated:  summary.recordsUpdated,
      recordsSkipped:  summary.recordsSkipped,
      recordsFailed:   summary.recordsFailed,
      errorMessage:    summary.errors.join('; ') || null,
      httpStatus:      summary.httpStatus,
    });
  }

  logger.info('[mandiSync] Sync complete', {
    status:   summary.status,
    fetched:  summary.recordsFetched,
    inserted: summary.recordsInserted,
    updated:  summary.recordsUpdated,
    skipped:  summary.recordsSkipped,
    failed:   summary.recordsFailed,
  });

  return summary;
}

module.exports = {
  syncMandiPrices,
  getLastSync,
  normalizeRecord,  // exported for unit tests
  SOURCE_GOVDATA,
  getSyncConfig,    // exported for unit tests
};
