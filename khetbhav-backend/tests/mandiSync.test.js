// Tests for the mandi price synchronisation service.
//
// All external HTTP calls are mocked; no real credentials or network access
// are used. The in-memory repository driver ensures Supabase is not touched.
//
// Test coverage:
//   - Record normalisation (valid, missing fields, zero price, malformed)
//   - syncMandiPrices: success, partial, credentials missing, provider timeout,
//     malformed response, duplicate deduplication, dry run, pagination
//   - Sync endpoint: unauthenticated, authenticated without admin secret,
//     authenticated with correct admin secret, dryRun query param
//   - Sync status endpoint
//   - Idempotency: calling sync twice does not double-insert records
//   - Government prices not editable by ordinary users

const request = require('supertest');
const { createApp } = require('../src/app');
const {
  normalizeRecord,
  SOURCE_GOVDATA,
  syncMandiPrices,
  getLastSync,
} = require('../src/services/mandiSyncService');

const app = createApp();

// ─── Helpers ─────────────────────────────────────────────────────────────────

function makeRawRecord(overrides = {}) {
  return {
    state: 'Maharashtra',
    district: 'Nashik',
    market: 'Lasalgaon APMC',
    commodity: 'Onion',
    variety: 'Red Nashik',
    min_price: '2100',
    max_price: '2680',
    modal_price: '2450',
    price_date: '2026-12-25',
    ...overrides,
  };
}

function makeApiResponse(records, total = null) {
  return {
    records,
    total: total ?? records.length,
    count: records.length,
  };
}

function mockFetch(responseBody, status = 200) {
  global.fetch = jest.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => 'application/json' },
    json: async () => responseBody,
    text: async () => JSON.stringify(responseBody),
  });
}

function mockFetchOnce(resolvedValue) {
  if (!global.fetch || !global.fetch.mockResolvedValueOnce) {
    global.fetch = jest.fn();
  }
  global.fetch.mockResolvedValueOnce(resolvedValue);
}

let savedFetch;
beforeAll(() => { savedFetch = global.fetch; });
afterEach(() => { global.fetch = savedFetch; });

// ─── normalizeRecord ──────────────────────────────────────────────────────────

describe('normalizeRecord', () => {
  test('maps a valid raw API record to the repository shape', () => {
    const result = normalizeRecord(makeRawRecord());
    expect(result).not.toBeNull();
    expect(result.mandiName).toBe('Lasalgaon APMC');
    expect(result.commodity).toBe('Onion');
    expect(result.variety).toBe('Red Nashik');
    expect(result.district).toBe('Nashik');
    expect(result.state).toBe('Maharashtra');
    expect(result.priceDate).toBe('2026-12-25');
    expect(result.modalPrice).toBe(2450);
    expect(result.minPrice).toBe(2100);
    expect(result.maxPrice).toBe(2680);
    expect(result.source).toBe(SOURCE_GOVDATA);
    expect(result.isDemonstration).toBe(false);
    expect(result.recordedByUserId).toBeNull();
  });

  test('derives min/max from modal when they are absent', () => {
    const result = normalizeRecord(makeRawRecord({ min_price: '', max_price: '' }));
    expect(result).not.toBeNull();
    expect(result.minPrice).toBe(Math.round(2450 * 0.9 * 100) / 100);
    expect(result.maxPrice).toBe(Math.round(2450 * 1.1 * 100) / 100);
  });

  test('defaults variety to "Local" when absent', () => {
    const result = normalizeRecord(makeRawRecord({ variety: '' }));
    expect(result).not.toBeNull();
    expect(result.variety).toBe('Local');
  });

  test('returns null when mandi name is absent', () => {
    expect(normalizeRecord(makeRawRecord({ market: '', mandi: '', apmc: '' }))).toBeNull();
  });

  test('returns null when commodity is absent', () => {
    expect(normalizeRecord(makeRawRecord({ commodity: '' }))).toBeNull();
  });

  test('returns null when price_date is absent', () => {
    expect(normalizeRecord(makeRawRecord({ price_date: '', arrival_date: '', date: '' }))).toBeNull();
  });

  test('returns null when modal_price is zero', () => {
    expect(normalizeRecord(makeRawRecord({ modal_price: '0' }))).toBeNull();
  });

  test('returns null when modal_price is negative', () => {
    expect(normalizeRecord(makeRawRecord({ modal_price: '-100' }))).toBeNull();
  });

  test('handles alternative field names: apmc, arrival_date', () => {
    const result = normalizeRecord({
      state: 'Maharashtra',
      district: 'Pune',
      apmc: 'Pune APMC',
      commodity: 'Tomato',
      variety: '',
      modal_price: '1500',
      arrival_date: '2026-12-20',
    });
    expect(result).not.toBeNull();
    expect(result.mandiName).toBe('Pune APMC');
    expect(result.priceDate).toBe('2026-12-20');
  });

  test('handles string numbers with leading/trailing whitespace', () => {
    const result = normalizeRecord(makeRawRecord({ modal_price: '  2450  ', min_price: '  2100  ' }));
    expect(result).not.toBeNull();
    expect(result.modalPrice).toBe(2450);
  });
});

// ─── syncMandiPrices — credentials missing ───────────────────────────────────

describe('syncMandiPrices — no API key', () => {
  test('reports an error when MANDI_PRICE_API_KEY is absent', async () => {
    // The current environment has no MANDI_PRICE_API_KEY set (setup.js never sets it).
    const result = await syncMandiPrices();

    // fetchAllPages throws per-state when no API key is configured.
    expect(['partial', 'failed']).toContain(result.status);
    expect(result.errors.some((e) => /MANDI_PRICE_API_KEY/.test(e))).toBe(true);
    expect(result.recordsFetched).toBe(0);
    expect(result.recordsInserted).toBe(0);
  });
});

// ─── syncMandiPrices — with mocked fetch ─────────────────────────────────────

describe('syncMandiPrices (unit — mocked fetch)', () => {
  // Override MANDI_PRICE_API_KEY for the duration of this describe block.
  const originalApiKey = process.env.MANDI_PRICE_API_KEY;
  const originalState  = process.env.MANDI_PRICE_FILTER_STATE;

  beforeEach(() => {
    process.env.MANDI_PRICE_API_KEY = 'test-api-key';
    process.env.MANDI_PRICE_FILTER_STATE = 'Maharashtra';
  });

  afterEach(() => {
    if (originalApiKey === undefined) delete process.env.MANDI_PRICE_API_KEY;
    else process.env.MANDI_PRICE_API_KEY = originalApiKey;
    if (originalState === undefined) delete process.env.MANDI_PRICE_FILTER_STATE;
    else process.env.MANDI_PRICE_FILTER_STATE = originalState;
  });

  test('inserts records returned by the provider', async () => {
    mockFetch(makeApiResponse([makeRawRecord({ market: 'Sync-Insert APMC', price_date: '2026-01-10' })]));
    const result = await syncMandiPrices();
    expect(result.status).toBe('success');
    expect(result.recordsFetched).toBe(1);
    expect(result.recordsInserted).toBe(1);
    expect(result.recordsUpdated).toBe(0);
    expect(result.recordsFailed).toBe(0);
  });

  test('skips records with missing mandatory fields', async () => {
    mockFetch(makeApiResponse([
      makeRawRecord({ market: 'Valid APMC', price_date: '2026-01-11' }),
      makeRawRecord({ market: '', mandi: '', price_date: '2026-01-11' }),  // no mandi
      makeRawRecord({ market: 'Zero Price APMC', modal_price: '0', price_date: '2026-01-11' }), // zero price
    ]));
    const result = await syncMandiPrices();
    expect(result.recordsFetched).toBe(3);
    expect(result.recordsInserted).toBe(1);
    expect(result.recordsFailed).toBe(2);
  });

  test('returns partial when one of two states fails', async () => {
    process.env.MANDI_PRICE_FILTER_STATE = 'Maharashtra,Gujarat';
    global.fetch = jest.fn()
      .mockResolvedValueOnce({          // Maharashtra succeeds
        ok: true, status: 200,
        json: async () => makeApiResponse([makeRawRecord({ market: 'MH APMC', price_date: '2026-02-01' })]),
        text: async () => '',
      })
      .mockRejectedValueOnce(new Error('Network timeout')); // Gujarat fails

    const result = await syncMandiPrices();
    expect(result.status).toBe('partial');
    expect(result.recordsInserted).toBe(1);
    expect(result.errors.length).toBeGreaterThan(0);
  });

  test('returns partial/failed when provider returns HTTP 403', async () => {
    mockFetch({ error: 'Key not authorised' }, 403);
    const result = await syncMandiPrices();
    expect(['partial', 'failed']).toContain(result.status);
    expect(result.errors.length).toBeGreaterThan(0);
  });

  test('handles a malformed (missing records array) provider response gracefully', async () => {
    mockFetch({ unexpected_key: 'something', records: null });
    const result = await syncMandiPrices();
    expect(['success', 'partial']).toContain(result.status);
    expect(result.recordsFetched).toBe(0);
    expect(result.recordsInserted).toBe(0);
  });

  test('dryRun skips database writes and reports would-insert count', async () => {
    mockFetch(makeApiResponse([
      makeRawRecord({ market: 'DryRun APMC', price_date: '2026-03-01' }),
      makeRawRecord({ market: 'DryRun APMC 2', price_date: '2026-03-01', commodity: 'Tomato' }),
    ]));

    const result = await syncMandiPrices({ dryRun: true });
    expect(result.dryRun).toBe(true);
    expect(result.recordsInserted).toBe(2);

    // Verify no rows were actually written (query returns only pre-existing rows).
    const listRes = await request(app)
      .get('/api/mandi-prices?commodity=Tomato')
      .set(authHeader('sync-dryrun-user'));
    // DryRun APMC 2 Tomato row should NOT be in the DB.
    const dryRunRow = listRes.body.find((r) => r.mandi === 'DryRun APMC 2');
    expect(dryRunRow).toBeUndefined();
  });

  test('idempotent: second sync with same data skips instead of re-inserting', async () => {
    const record = makeRawRecord({ market: 'Idempotent APMC', price_date: '2026-04-01' });

    mockFetch(makeApiResponse([record]));
    const first = await syncMandiPrices();
    expect(first.recordsInserted).toBe(1);

    mockFetch(makeApiResponse([record]));
    const second = await syncMandiPrices();
    expect(second.recordsInserted).toBe(0);
    expect(second.recordsSkipped).toBe(1);
  });

  test('updates modal_price when provider returns a new value for the same row', async () => {
    const base = { market: 'Update APMC', price_date: '2026-05-01', commodity: 'Wheat', variety: 'Lokwan' };

    mockFetch(makeApiResponse([makeRawRecord({ ...base, modal_price: '2450' })]));
    await syncMandiPrices();

    mockFetch(makeApiResponse([makeRawRecord({ ...base, modal_price: '2600' })]));
    const second = await syncMandiPrices();
    expect(second.recordsUpdated).toBe(1);
    expect(second.recordsInserted).toBe(0);
  });

  test('government prices cannot be deleted by ordinary users', async () => {
    mockFetch(makeApiResponse([makeRawRecord({ market: 'Gov APMC Delete Test', price_date: '2026-06-01' })]));
    await syncMandiPrices();

    const listRes = await request(app)
      .get('/api/mandi-prices')
      .set(authHeader('gov-delete-user'));

    const govRow = listRes.body.find(
      (r) => r.source === SOURCE_GOVDATA && r.mandi === 'Gov APMC Delete Test',
    );
    expect(govRow).toBeDefined();

    const del = await request(app)
      .delete(`/api/mandi-prices/${govRow.id}`)
      .set(authHeader('gov-delete-user'));
    expect(del.status).toBe(403);
  });

  test('paginated API: stops after provider returns fewer records than the page limit', async () => {
    // The sync service stops fetching when a page returns fewer records
    // than the page limit (indicating the last page).
    // With default pageLimit=500 and only 2 records on the only page,
    // the loop stops after page 1.
    mockFetch(makeApiResponse([
      makeRawRecord({ market: 'SinglePage1 APMC', price_date: '2026-07-01' }),
      makeRawRecord({ market: 'SinglePage2 APMC', price_date: '2026-07-01' }),
    ], 2)); // total=2, matches records returned

    const result = await syncMandiPrices();
    expect(result.recordsFetched).toBe(2);
    expect(result.recordsInserted).toBe(2);
    // Only one fetch call was made (no pagination needed).
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });
});

// ─── POST /api/mandi/sync ─────────────────────────────────────────────────────

describe('POST /api/mandi/sync', () => {
  const adminSecret = 'test-endpoint-admin-secret';
  const savedSecret = process.env.MANDI_SYNC_ADMIN_SECRET;
  const savedApiKey = process.env.MANDI_PRICE_API_KEY;

  beforeEach(() => {
    process.env.MANDI_SYNC_ADMIN_SECRET = adminSecret;
    process.env.MANDI_PRICE_API_KEY = 'test-api-key';
  });

  afterEach(() => {
    if (savedSecret === undefined) delete process.env.MANDI_SYNC_ADMIN_SECRET;
    else process.env.MANDI_SYNC_ADMIN_SECRET = savedSecret;
    if (savedApiKey === undefined) delete process.env.MANDI_PRICE_API_KEY;
    else process.env.MANDI_PRICE_API_KEY = savedApiKey;
  });

  test('returns 401 when request is unauthenticated', async () => {
    const res = await request(app)
      .post('/api/mandi/sync')
      .set('X-Admin-Secret', adminSecret)
      .send({});
    expect(res.status).toBe(401);
  });

  test('returns 403 when authenticated but no admin-secret header', async () => {
    const res = await request(app)
      .post('/api/mandi/sync')
      .set(authHeader('sync-admin'))
      .send({});
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  test('returns 403 when authenticated but admin secret is wrong', async () => {
    const res = await request(app)
      .post('/api/mandi/sync')
      .set(authHeader('sync-admin'))
      .set('X-Admin-Secret', 'wrong-secret')
      .send({});
    expect(res.status).toBe(403);
  });

  test('returns 200 with sync result when admin secret is correct (dryRun=true)', async () => {
    mockFetch(makeApiResponse([]));

    const res = await request(app)
      .post('/api/mandi/sync?dryRun=true')
      .set(authHeader('sync-admin'))
      .set('X-Admin-Secret', adminSecret)
      .send({});

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('status');
    expect(res.body.dryRun).toBe(true);
    expect(res.body).toHaveProperty('provider', 'data.gov.in');
  });
});

// ─── GET /api/mandi/sync/status ───────────────────────────────────────────────

describe('GET /api/mandi/sync/status', () => {
  const adminSecret = 'test-status-admin-secret';
  const savedSecret = process.env.MANDI_SYNC_ADMIN_SECRET;

  beforeEach(() => {
    process.env.MANDI_SYNC_ADMIN_SECRET = adminSecret;
  });

  afterEach(() => {
    if (savedSecret === undefined) delete process.env.MANDI_SYNC_ADMIN_SECRET;
    else process.env.MANDI_SYNC_ADMIN_SECRET = savedSecret;
  });

  test('returns 401 when unauthenticated', async () => {
    const res = await request(app).get('/api/mandi/sync/status');
    expect(res.status).toBe(401);
  });

  test('returns 403 without admin-secret header', async () => {
    const res = await request(app)
      .get('/api/mandi/sync/status')
      .set(authHeader('status-admin'));
    expect(res.status).toBe(403);
  });

  test('returns sync configuration when admin secret is correct', async () => {
    const res = await request(app)
      .get('/api/mandi/sync/status')
      .set(authHeader('status-admin'))
      .set('X-Admin-Secret', adminSecret);

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('provider', 'data.gov.in');
    expect(res.body).toHaveProperty('resourceId');
    expect(res.body).toHaveProperty('cronSchedule');
    expect(res.body).toHaveProperty('providerUrl');
    expect(Array.isArray(res.body.filterStates)).toBe(true);
    expect(Object.prototype.hasOwnProperty.call(res.body, 'lastSync')).toBe(true);
    // In-memory driver has no sync log table; lastSync falls back to null.
    expect(res.body.lastSync).toBeNull();
  });
});
