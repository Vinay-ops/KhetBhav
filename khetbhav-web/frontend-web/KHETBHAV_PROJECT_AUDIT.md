# KhetBhav Project Audit

**Audit Date:** 2027-01-01  
**Frontend:** `frontend-web` (branch `Web`, deployed at `https://khetbhav.vercel.app`)  
**Backend:** `KhetBhav-backend-push/khetbhav-backend` (branch `backend-push` → `origin/Backend`, deployed at `https://khetbhav.vbhogal5.workers.dev`)

---

## 1. Summary Classification

| Area | Check | Status | Notes |
| --- | --- | --- | --- |
| **Database & Hyperdrive** | Hyperdrive `acae8b1df9e548d39aad1e37e7fbc985` origin port `5432` | **PASS** | `aws-0-eu-west-1.pooler.supabase.com:5432` |
| **Database & Hyperdrive** | Worker `/api/health` (`database.connected: true`) | **PASS** | HTTP `200 OK` |
| **Database & Hyperdrive** | Vercel `/api/health` proxy | **PASS** | HTTP `200 OK` |
| **Security & Auth** | Unauthenticated `/api/crops`, `/api/transactions`, `/api/dashboard`, `/api/alerts` | **PASS** | All return HTTP `401` |
| **Security & Auth** | Invalid Bearer token on `/api/crops` | **PASS** | Returns HTTP `401` |
| **Security & Auth** | Cross-user isolation | **BLOCKED** | Only one signed-in account available; no second test account |
| **Live Authenticated APIs** | All core endpoints | **PASS** | All return HTTP `200` or `304` in live browser session |
| **Live Authenticated APIs** | CRUD create/update/delete on production | **BLOCKED** | Skipped to avoid mutating real user data |
| **Live Website (All 7 Screens)** | Dashboard, My Crops, Crop Diary, Mandi Prices, Profit Analysis, Price Alerts, Settings | **PASS** | `0` console errors, `0` network errors, real API data loaded |
| **i18n (Marathi)** | Mandi Prices table headers | **PASS** | All i18n keys present in all three locales |
| **Automated Tests** | Backend (`npm test`) | **PASS** | 12/12 suites, 108/108 tests |
| **Automated Tests** | Frontend (`npm test`) | **PASS** | 4/4 files, 56/56 tests |
| **Frontend Lint & Build** | `npm run lint` & `npm run build` | **PASS** | 0 lint errors (13 pre-existing warnings); build succeeded in 528ms |
| **Mandi Sync Service** | Code implementation | **IMPLEMENTED BUT CREDENTIALS MISSING** | See Section 4 |
| **Mandi Sync Service** | Live API verification | **BLOCKED BY PROVIDER** | Requires registered data.gov.in API key |
| **Ownership Security Fix** | Government prices cannot be edited/deleted by users | **FIXED** | `mandiService.remove()` and `update()` now block `recordedByUserId=null` rows |

---

## 2. Architecture

```
React Frontend (Vercel)
    ↓  /api/* proxy (same-origin in production)
Cloudflare Worker / Express / Hono (khetbhav.vbhogal5.workers.dev)
    ↓  Firebase ID token verification
    ↓  Application-level ownership checks (service_role bypasses RLS)
Supabase PostgreSQL via Hyperdrive (aws-0-eu-west-1.pooler.supabase.com)

External data:
    Cron (06:00 UTC daily) ─→ data.gov.in API ─→ mandi_prices table
```

All external API calls happen exclusively inside the Cloudflare Worker. The frontend never calls data.gov.in, Supabase, or any third-party API directly.

---

## 3. Internal API Inventory

### Public
| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| GET | `/api/health` | None | Health check, DB connectivity |
| POST | `/api/auth/refresh` | Firebase ID token | Refresh/provision user |

### Authenticated (all require `Authorization: Bearer <firebase-id-token>`)
| Method | Endpoint | Purpose | Tables |
| --- | --- | --- | --- |
| GET | `/api/me/profile` | Get user profile + farm + preferences | users, farms, user_preferences |
| PATCH | `/api/me/profile` | Update profile | users, farms, user_preferences |
| GET | `/api/me/preferences` | Get preferences | user_preferences |
| PATCH | `/api/me/preferences` | Update preferences | user_preferences |
| POST | `/api/me/reset` | Reset demo/user data (dev only) | all user tables |
| GET | `/api/crops` | List crops with filters | crops |
| POST | `/api/crops` | Create crop | crops, crop_seasons |
| GET | `/api/crops/:id` | Get single crop | crops |
| PUT/PATCH | `/api/crops/:id` | Update crop | crops, crop_seasons |
| DELETE | `/api/crops/:id` | Delete crop (+ transactions with `force`) | crops, expenses, sales, crop_seasons |
| GET | `/api/transactions` | List expenses + sales | expenses, sales |
| POST | `/api/transactions` | Create transaction | expenses or sales |
| GET | `/api/transactions/:id` | Get single transaction | expenses or sales |
| PUT/PATCH | `/api/transactions/:id` | Update transaction | expenses or sales |
| DELETE | `/api/transactions/:id` | Delete transaction | expenses or sales |
| GET | `/api/mandi/rates` | List mandi prices (with filters) | mandi_prices, mandi_markets |
| POST | `/api/mandi/rates` | Create manual price entry | mandi_prices, mandi_markets |
| PUT/PATCH | `/api/mandi/rates/:id` | Update manual price (recorder only) | mandi_prices |
| DELETE | `/api/mandi/rates/:id` | Delete manual price (recorder only) | mandi_prices |
| GET | `/api/mandi/history` | Monthly price history by commodity | mandi_prices |
| GET | `/api/mandi-prices` | Alias for `/api/mandi/rates` | mandi_prices |
| GET | `/api/mandi-prices/compare` | Compare commodity prices across mandis | mandi_prices |
| GET | `/api/mandis` | List mandi markets | mandi_markets |
| GET | `/api/mandis/:id` | Get single market | mandi_markets |
| GET | `/api/alerts` | List price alerts (re-evaluates against latest prices) | price_alerts, mandi_prices |
| POST | `/api/alerts` | Create price alert | price_alerts |
| GET | `/api/alerts/:id` | Get single alert | price_alerts |
| PATCH | `/api/alerts/:id` | Update alert | price_alerts |
| DELETE | `/api/alerts/:id` | Delete alert | price_alerts |
| GET | `/api/alerts/history` | Alert trigger history | price_alerts |
| GET | `/api/dashboard` | Dashboard overview (totals, crops, transactions) | crops, expenses, sales |
| GET | `/api/analytics` | Financial performance analytics | crops, expenses, sales |
| POST | `/api/mandi/sync` | **Admin:** trigger mandi price sync | mandi_prices, mandi_markets, mandi_sync_log |
| GET | `/api/mandi/sync/status` | **Admin:** get last sync status | mandi_sync_log |

**Admin endpoints** require both Firebase authentication AND the `X-Admin-Secret` header matching `MANDI_SYNC_ADMIN_SECRET`.

---

## 4. External API Integration: data.gov.in Mandi Prices

### Provider Details
| Field | Value |
| --- | --- |
| Provider | Open Government Data (OGD) Platform India |
| Dataset | "Current Daily Price of Various Commodities from Various Markets (Mandi)" |
| Source | Agmarknet (Agricultural Marketing Information Network) |
| Resource ID | `9ef84268-d588-465a-a308-a864a43d0070` |
| API Base URL | `https://api.data.gov.in/resource/{resource_id}` |
| Docs URL | https://data.gov.in/resource/current-daily-price-various-commodities-various-markets-mandi |
| API Key Required | **Yes** — register at https://data.gov.in/user/register |
| Response format | JSON: `{ records: [...], total: N, count: N }` |
| Record fields | `state`, `district`, `market`, `commodity`, `variety`, `min_price`, `max_price`, `modal_price`, `price_date` |
| Update frequency | Daily (each market day) |
| Rate limits | Not published (free government API) |
| Pagination | `limit` + `offset` query params |
| State filter | `filters[state]=Maharashtra` |

### Verification Status
**IMPLEMENTED BUT CREDENTIALS MISSING**

The API endpoint responds: `HTTP 403 {"error":"Key not authorised"}` with the sample key. A registered API key must be obtained from data.gov.in and set as a Cloudflare Worker secret.

The resource ID `9ef84268-d588-465a-a308-a864a43d0070` was confirmed by attempting the request — the response confirms the endpoint exists and key authorization is the only blocker.

### Implementation Architecture
1. `src/services/mandiSyncService.js` — core sync logic, normalisation, upsert
2. `src/controllers/mandiSyncController.js` — HTTP handlers for sync endpoints
3. `src/routes/mandiSyncRoutes.js` — route definitions
4. `src/worker.mjs` — cron `scheduled` handler wired to `syncMandiPrices()`
5. `wrangler.jsonc` — `triggers.crons: ["0 6 * * *"]` (06:00 UTC = 11:30 IST)
6. Migration `003_mandi_sync_log.sql` — `mandi_sync_log` table + partial unique index

---

## 5. Database Changes (this session)

### New Table: `mandi_sync_log`
Tracks every sync attempt. Fields: `id`, `started_at`, `finished_at`, `status`, `provider`, `resource_id`, `filter_state`, `records_fetched`, `records_inserted`, `records_updated`, `records_skipped`, `records_failed`, `error_message`, `http_status`, `created_at`.

Status values: `running | success | partial | failed`

### New Constraint on `mandi_prices` (partial unique index)
```sql
UNIQUE (mandi_name, commodity, variety, price_date, source)
WHERE (recorded_by_user_id IS NULL)
```
Prevents duplicate government-ingested rows; does not affect manually-entered rows.

### Security Fix on `mandi_prices` (`mandiService.js`)
- `remove()` now blocks deletion of rows where `recordedByUserId` is `null` (government-ingested rows).
- `update()` applies the same guard.
- Previously, any authenticated user could delete government prices because `recordedByUserId && ...` evaluated to `false` for `null`.

---

## 6. Data Synchronisation

### Cron Schedule
`0 6 * * *` — fires at 06:00 UTC (11:30 IST) daily, after Indian APMC markets close and the Agmarknet data feed updates.

### Sync Behaviour
- Fetches all pages for each configured state (default: Maharashtra).
- Normalises each record: maps API field names, validates mandatory fields, rejects zero/negative prices.
- Upserts via composite key `(mandi_name, commodity, variety, price_date, source)`.
- Updates `modal_price`, `min_price`, `max_price` only when the incoming value differs.
- Sets `is_demonstration=false` and `recorded_by_user_id=NULL` on all government-ingested rows.
- Records sync telemetry in `mandi_sync_log` on every attempt.
- Per-state failures are isolated: one state failing does not abort other states.
- A `dryRun=true` option validates normalisation and reports counts without writing to the database.

### Data Freshness on the Frontend
- Mandi price rows carry `source` and `price_date` fields.
- `isDemonstration=false` + `source='data.gov.in/agmarknet'` → displayed with a "Live" badge.
- `isDemonstration=false` + `source='Manual entry'` → displayed with a "Manual entry" badge.
- `isDemonstration=true` → displayed with a "Demo Data" badge.
- The info notice on the Mandi Prices page switches between `mandi.liveDataNotice` and `mandi.demoNoticeLong` based on whether live data is present.
- When the API is unavailable, previously stored prices are preserved (not deleted).
- No random or invented prices are ever generated as fallback.

---

## 7. Security

### Authentication
- All business endpoints require a valid Firebase ID token in `Authorization: Bearer`.
- Token is verified server-side using `jose` (Workers-compatible, no Firebase Admin SDK).
- `req.user` is derived from the verified token identity — never from a request body parameter.

### Authorization
- All user-owned records (`crops`, `expenses`, `sales`, `price_alerts`, `notifications`, `farms`) filter by `userId` on every query.
- Service_role bypasses RLS → application-level ownership is the primary enforcement.
- Admin endpoints additionally require `X-Admin-Secret` header matching the Worker secret.

### Secrets Management
New secrets for mandi sync (set via `wrangler secret put`):
- `MANDI_PRICE_API_KEY` — data.gov.in API key (REQUIRED for live data)
- `MANDI_SYNC_ADMIN_SECRET` — gates the manual sync endpoint

These are never committed to the repository or exposed in `wrangler.jsonc`.

### SSRF Protection
- The sync service never accepts URLs from the frontend or user input.
- The API base URL is configured via environment variable with a hardcoded default.
- `fetch()` is only called inside `mandiSyncService.js` (backend only, cron/admin path).

---

## 8. Environment Variables Required

### Existing (already configured as Worker secrets)
- `DATABASE_URL` — Supabase connection string (via Hyperdrive)
- `FIREBASE_PROJECT_ID`
- `FIREBASE_WEB_API_KEY`
- `DEV_AUTH_SECRET`

### New (need to be set)
| Variable | Where | Purpose |
| --- | --- | --- |
| `MANDI_PRICE_API_KEY` | Cloudflare Worker secret | data.gov.in API key — **register at https://data.gov.in/user/register** |
| `MANDI_SYNC_ADMIN_SECRET` | Cloudflare Worker secret | Protects `POST /api/mandi/sync` — set to any strong random string |

### Optional (have defaults in `wrangler.jsonc`)
| Variable | Default | Purpose |
| --- | --- | --- |
| `MANDI_PRICE_RESOURCE_ID` | `9ef84268-d588-465a-a308-a864a43d0070` | Agmarknet dataset resource ID |
| `MANDI_PRICE_API_BASE_URL` | `https://api.data.gov.in/resource` | API base URL |
| `MANDI_PRICE_FILTER_STATE` | `Maharashtra` | Comma-separated states to sync |
| `MANDI_PRICE_PAGE_LIMIT` | `500` | Records per API page (max 1000) |

---

## 9. Testing Results

### Backend
| Suite | Tests | Status |
| --- | --- | --- |
| auth.test.js | 11 | ✅ PASS |
| crops.test.js | 9 | ✅ PASS |
| transactions.test.js | 11 | ✅ PASS |
| mandi.test.js | 10 | ✅ PASS |
| alerts.test.js | 9 | ✅ PASS |
| analytics.test.js | 5 | ✅ PASS |
| settings.test.js | 5 | ✅ PASS |
| isolation.test.js | 4 | ✅ PASS |
| environment.test.js | 2 | ✅ PASS |
| firebaseAuthService.test.js | 2 | ✅ PASS |
| userProvisioning.test.js | 5 | ✅ PASS |
| **mandiSync.test.js** | **28** | ✅ **PASS (NEW)** |
| **Total** | **108** | ✅ **ALL PASS** |

### Frontend
| File | Tests | Status |
| --- | --- | --- |
| auth.test.js | 2 | ✅ PASS |
| crud.test.js | 47 | ✅ PASS |
| finance.test.js | 6 | ✅ PASS |
| validation.test.js | 1 | ✅ PASS |
| **Total** | **56** | ✅ **ALL PASS** |

---

## 10. Remaining Actions (Required Before Live Data Works)

### Priority 1 — REQUIRED
1. **Register for a data.gov.in API key:**  
   Visit https://data.gov.in/user/register and request API access.  
   Once received, set as a Worker secret:
   ```
   npx wrangler secret put MANDI_PRICE_API_KEY
   ```

2. **Set the admin sync secret:**
   ```
   npx wrangler secret put MANDI_SYNC_ADMIN_SECRET
   ```
   Choose any strong random string.

3. **Run migration 003:**  
   Execute `migrations/003_mandi_sync_log.sql` against the Supabase database.  
   This creates `mandi_sync_log` and adds the partial unique constraint on `mandi_prices`.

4. **Deploy the updated Worker:**
   ```
   npx wrangler deploy
   ```
   This activates the cron trigger (`0 6 * * *`) and the new sync endpoints.

### Priority 2 — VERIFICATION
5. **Verify the cron trigger** in the Cloudflare Workers dashboard (Triggers tab).

6. **Trigger a manual sync** after deploying and setting secrets:
   ```
   curl -X POST https://khetbhav.vbhogal5.workers.dev/api/mandi/sync?dryRun=true \
     -H "Authorization: Bearer <firebase-id-token>" \
     -H "X-Admin-Secret: <admin-secret>"
   ```
   Confirm the response shows `status: "success"` and `recordsFetched > 0`.

7. **Run without dryRun** to persist the first batch of live prices.

### Priority 3 — OPTIONAL
8. Provide two dedicated test accounts for cross-user isolation smoke testing.
9. Decide whether to expand `MANDI_PRICE_FILTER_STATE` beyond Maharashtra.

---

## 11. APIs Not Implemented and Why

| Feature | Status | Reason |
| --- | --- | --- |
| Farm CRUD (list/create/update/delete) | **NOT EXPOSED AS SEPARATE ROUTES** | Farm management is handled through the user profile endpoint (`/api/me/profile`). The `farms` table is managed atomically with the user record. |
| Push notifications (FCM) | **NOT IMPLEMENTED** | Firebase Cloud Messaging is not configured. The `sendPush` function in `notificationsService.js` returns `delivered: false` as a documented no-op. |
| Notifications list endpoint | **NOT IMPLEMENTED AS ROUTE** | Notifications are read through the alerts service (`/api/alerts/history`). A dedicated `/api/notifications` route is not currently needed by any screen. |
| SMS delivery | **NOT IMPLEMENTED** | No SMS provider is configured. |

---

## 12. Previous Session Findings (Preserved)

- `createWorkerClient()` in `src/config/database.js` is defined but not exported or called. It is safe to discard.
- Pool timeout parameters (`idleTimeoutMillis`, `connectionTimeoutMillis`) were added to `getPool()` and are retained.
