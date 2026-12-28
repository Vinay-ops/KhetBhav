# API Requirements

This document describes the **implemented** REST contract of the KhetBhav
backend (Node.js + Express, at `khetbhav-backend/`). It reflects the actual
routes, controllers, services and Zod validators in the repository — not a
proposal. The React web client consumes these endpoints through
`src/services/*/*Service.js` (the `http` data provider).

> **Status.** The backend is implemented. A PostgreSQL schema (11 tables) and an
> in-memory driver both exist; the API is exercised over HTTP by the web client.
> The server never trusts a client-supplied user id — identity comes from the
> verified bearer token (see §2). Behaviours that are **not** implemented yet
> (live government price ingestion, FCM push delivery) are called out explicitly
> at the end of each relevant section and in §13.

Source of truth for this document: `src/routes/*`, `src/controllers/*`,
`src/services/*`, `src/validators/*`, `src/utils/http.js`,
`src/middleware/errorHandler.js`.

## 1. Conventions

| Aspect | Convention (from `src/app.js`, `src/utils/http.js`, `src/middleware/*`) |
| --- | --- |
| Route prefix | `API_PREFIX`, default `/api` (e.g. `/api/crops`) |
| Base URL | Frontend `VITE_API_BASE_URL` (empty = same-origin) |
| Format | JSON request/response; body limit 1 MB |
| Auth header | `Authorization: Bearer <token>` on every business route (§2) |
| Timeout (client) | `VITE_API_TIMEOUT_MS` (default 15000 ms) |
| Response body | Single resources and lists return the payload **directly** — objects/arrays are **not** wrapped in a `data` field |
| Pagination | Opt-in via `?page=&pageSize=`. When requested, metadata is returned in headers `X-Total-Count`, `X-Page`, `X-Page-Size`; the body stays a bare array |
| IDs | UUIDs (server-generated). Legacy short ids (`crop-…`, `tx-…`, `m-…`, `al-…`) appear only in the isolated mock provider used by unit tests |
| Timestamps | ISO-8601 strings (`createdAt`, `updatedAt`) |
| CORS | Allow-list from `CORS_ORIGINS` (default `http://localhost:5173`, `http://localhost:4173`); requests without an `Origin` header are allowed |

### Error response shape (implemented)

All errors are serialised by `src/middleware/errorHandler.js`:

```json
{
  "error": {
    "code": "BAD_REQUEST",
    "message": "Request validation failed.",
    "details": { "amount": "Amount must be greater than zero." }
  }
}
```

`details` is present only for validation/business errors. Codes map 1:1 to
statuses:

| Status | Code | Typical cause |
| --- | --- | --- |
| 400 | `BAD_REQUEST` | Zod validation failure (`details` keyed by field), malformed JSON, cross-user reference inside a write |
| 401 | `UNAUTHORIZED` | Missing/invalid/expired bearer token |
| 403 | `FORBIDDEN` | Editing/removing a mandi rate recorded by another user; disabled account; production-only guards |
| 404 | `NOT_FOUND` | Unknown id, or a resource owned by another user (cross-user reads/updates/deletes are hidden as 404) |
| 409 | `CONFLICT` | Deleting a crop that still has financial history without `?force=true` |
| 422 | `UNPROCESSABLE_ENTITY` | Defined in the error helper; not currently raised by any route |
| 500 | `INTERNAL_ERROR` | Unexpected error (no stack traces or DB internals leak) |

Known PostgreSQL error codes are normalised: `23505` → 409, `23503` → 400,
`22P02` → 400.

### Validation

Every route validates its inputs with Zod via `src/middleware/validate.js`
against the `body`, `query` or `params` segment. Unknown keys are stripped.
Query values are coerced (numbers, enums, booleans). A failure returns `400`
with a field-keyed `details` object.

---

## 2. Authentication

Identity is resolved by `src/middleware/authenticate.js` from the bearer token —
**never** from a body or query parameter — and the local user row is provisioned
on demand (`usersService.provisionUser`).

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| POST | `/api/auth/dev-token` | No | **Only registered when `NODE_ENV !== production` AND `ALLOW_DEV_AUTH=true`.** Body needs `uid` or `email` (optional `name`). Returns `{ token, tokenType: "Bearer", expiresInSeconds: 43200, provider: "dev", warning }`. Missing subject → 400 with `details: { field: "uid" }`. |

Modes (`AUTH_MODE`):

- **`firebase`** (production) — the token is a Firebase ID token, verified with
  the Firebase Admin SDK. Token errors map to 401/403.
- **`dev`** (local) — the token is an HMAC-signed token issued by
  `/api/auth/dev-token`. The web client bootstraps one automatically in local
  development (`src/services/auth/authService.js`) and stores it under
  `khetbhav:auth:token`.

There is no register/login/refresh/logout endpoint: production auth is delegated
entirely to Firebase. The frontend uses `bootstrapAuth()` only when Firebase is
disabled.

---

## 3. Health

| Method | Path | Auth | Response |
| --- | --- | --- | --- |
| GET | `/api/health` | No | `{ status, timestamp, uptimeSeconds, environment, database: { driver, connected, error? }, auth: { mode, firebaseConfigured } }` |

Also mounted at the app root (`/health`). With the `postgres` driver a
best-effort probe runs; if the database is unreachable the response is `503` with
`status: "degraded"` and `database.connected: false`.

---

## 4. Crops

Implemented in `cropsController` / `cropsService`; consumed by `cropsService`
(frontend) as `/crops`.

| Method | Path | Purpose | Query / Body | Response |
| --- | --- | --- | --- | --- |
| GET | `/api/crops` | List crops | `search, season, status, farmId, sortBy, direction, from, to, page, pageSize` | `Crop[]` |
| GET | `/api/crops/summary` | Aggregate summary | — | `{ total, active, totalAreaAcres, bySeason, byStatus }` |
| GET | `/api/crops/:cropId` | Get one | — | `Crop` |
| POST | `/api/crops` | Create | `CropInput` | `Crop` (201) |
| PATCH \| PUT | `/api/crops/:cropId` | Update (partial) | `CropInput` (all optional) | `Crop` |
| DELETE | `/api/crops/:cropId` | Delete | `?force=true\|false\|1\|0` | `{ deleted: true, removedTransactions: { expenses, sales } }` |

`CropInput`:

```json
{
  "name": "Wheat",
  "variety": "Lokwan",
  "season": "rabi",
  "cultivationStatus": "growing",
  "areaAcres": 3.5,
  "sowingDate": "2026-11-12",
  "expectedHarvestDate": "2027-03-18",
  "location": "North Plot",
  "farmName": "Pimpalgaon Baswant",
  "farmId": "0b6f...uuid",
  "imageUrl": ""
}
```

Rules and validation:

- `name` is required (≤ 120). `season` ∈ `kharif|rabi|zaid`; `cultivationStatus`
  ∈ `planned|sown|growing|harvested`; `areaAcres` 0–100000; dates `YYYY-MM-DD`.
- `farmId` (optional) must reference a farm owned by the caller; otherwise 400.
- On create/update the service keeps `crop_seasons` in step (season + year
  derived from `sowingDate`).
- A returned `Crop` is `{ id, userId, farmId, name, variety, season,
  cultivationStatus, areaAcres, sowingDate, expectedHarvestDate, location,
  farmName, imageUrl, createdAt, updatedAt }`.
- **Protected delete:** if the crop has expenses or sales and `force` is not
  passed, the API returns **409** with
  `details: { cropId, expenses, sales, requiresConfirmation: true }`. With
  `?force=true` the dependents (expenses, sales, crop seasons) are removed too.

`GET /api/crops/summary` returns
`{ total, active, totalAreaAcres, bySeason: { kharif, rabi, zaid },
byStatus: { planned, sown, growing, harvested } }` (`active` = not `harvested`).
Errors: 400, 404. Related screen: My Crops (`/crops`).

---

## 5. Crop Diary — Transactions (Expenses and Sales)

Implemented in `transactionsController` / `transactionsService`; consumed by
`diaryService` (frontend) as `/transactions`. Expenses and sales are stored in
separate tables but exposed through one unified shape, separated by `type`.

| Method | Path | Purpose | Query / Body | Response |
| --- | --- | --- | --- | --- |
| GET | `/api/transactions` | List | `type, cropId, categoryId, from, to, search, sortBy, direction, page, pageSize` | `Transaction[]` |
| GET | `/api/transactions/summary` | Totals for the same filters | same query as list | `{ expenses, income, net, count, margin, expenseCount, saleCount }` |
| GET | `/api/transactions/:transactionId` | Get one | — | `Transaction` |
| POST | `/api/transactions` | Create | `TransactionInput` | `Transaction` (201) |
| PATCH \| PUT | `/api/transactions/:transactionId` | Update | `TransactionInput` (partial) | `Transaction` |
| DELETE | `/api/transactions/:transactionId` | Delete | — | `{ deleted: true }` |

`TransactionInput` is a **Zod discriminated union on `type`** — an expense and a
sale can never be mixed in one payload.

### 5.1 Expense

```json
{
  "type": "expense",
  "cropId": "0b6f...uuid",
  "categoryId": "fertilizers",
  "description": "DAP & Urea fertilizer (6 bags)",
  "amount": 5400,
  "date": "2026-12-18"
}
```

`description` and `amount` (> 0) are required. `categoryId` ∈ `seeds`,
`fertilizers`, `pesticides`, `labour`, `irrigation`, `machinery`,
`transportation`, `other` (defaults to `other`).

### 5.2 Sale

```json
{
  "type": "income",
  "cropId": "0b6f...uuid",
  "description": "Onion lot sale (14 qtl)",
  "quantity": 14,
  "unit": "qtl",
  "pricePerUnit": 2450,
  "date": "2026-12-22",
  "mandi": "Lasalgaon APMC",
  "buyer": "Lasalgaon APMC"
}
```

`quantity` and `pricePerUnit` are required and positive; `unit` ∈ `qtl|kg|ton`
(default `qtl`). **`amount` is derived server-side** as
`quantity × pricePerUnit` and is never accepted from the client.

`Transaction` shapes (`transactionsService.toApi`):

- income — `{ id, type: "income", cropId, categoryId: "crop-sale", description,
  amount, date, quantity, unit, pricePerUnit, mandi, buyer, createdAt, updatedAt }`
- expense — `{ id, type: "expense", cropId, categoryId, description, amount,
  date, createdAt, updatedAt }`

Errors: 400 (`cropId` must be an owned crop; failed validation), 404. Related
screens: Crop Diary (`/diary`), Dashboard, Profit Analysis.

---

## 6. Expenses / Sales (module views)

There is no separate expense or sale endpoint — both are transactions with
`type=expense` / `type=income`. The list and summary endpoints accept
`?type=expense` or `?type=income` for filtering. Sales always carry
`categoryId: "crop-sale"`.

---

## 7. Mandi Markets & Prices

Implemented in `mandiController` / `mandiService`. Mandi prices are shared market
reference data: readable by every authenticated farmer, but a manually recorded
rate may only be edited/removed by the user who recorded it.

### 7.1 Canonical routes (`/api/mandi-prices`)

| Method | Path | Purpose | Query / Body | Response |
| --- | --- | --- | --- | --- |
| GET | `/api/mandi-prices` | List rates | `commodity, variety, district, state, mandiId, minPrice, maxPrice, from, to, search, sortBy, direction, page, pageSize` | `MandiRate[]` |
| GET | `/api/mandi-prices/compare` | Compare a commodity across mandis | `commodity, variety, district, state` | see below |
| GET | `/api/mandi-prices/history` | Monthly modal-price history | `commodity` | `MandiHistoryRow[]` |
| GET | `/api/mandi-prices/markets` | List markets | — | `MandiMarket[]` |
| GET | `/api/mandi-prices/:priceId` | Get one rate | — | `MandiRate` |
| POST | `/api/mandi-prices` | Create a manual rate | `MandiRateInput` | `MandiRate` (201) |
| PATCH \| PUT | `/api/mandi-prices/:priceId` | Update | `MandiRateInput` (partial) | `MandiRate` |
| DELETE | `/api/mandi-prices/:priceId` | Delete | — | `{ deleted: true }` |

`MandiRateInput`:

```json
{
  "mandi": "Lasalgaon APMC",
  "commodity": "Onion",
  "variety": "Red Nashik",
  "district": "Nashik",
  "state": "Maharashtra",
  "distanceKm": 22,
  "minPrice": 2100,
  "maxPrice": 2680,
  "modalPrice": 2450,
  "transportCostPerQtl": 85,
  "updatedDate": "2026-12-25"
}
```

`mandi` and `commodity` are required; `modalPrice` must be > 0. When
`minPrice`/`maxPrice` are omitted the service derives `round(modal × 0.9)` /
`round(modal × 1.1)`.

`MandiRate` (`mandiService.toApi`): `{ id, mandiId, mandi, mandiName, commodity,
variety, district, state, distanceKm, minPrice, maxPrice, modalPrice,
transportCostPerQtl, netReturnPerQtl, updatedDate, priceDate, source,
isDemonstration, createdAt, updatedAt }`. `netReturnPerQtl` = `modalPrice −
transportCostPerQtl`.

`MandiRate` rules:

- Manual creates set `source: "Manual entry"`, `isDemonstration: false`, tag the
  row with `recordedByUserId`, and ensure a matching `mandi_markets` row exists.
- **Only the recorder may update/delete** a manually entered rate; another user
  gets **403**. Rows with no recorder (ingested) are not writable by ordinary
  users.
- Creating or updating a rate re-evaluates the caller's price alerts for that
  commodity (updating `currentPrice` and possibly emitting a notification) — see
  §8. Evaluation failures never break the price write.
- `compare` returns
  `{ commodity, variety, count, minModalPrice, maxModalPrice, best, prices }`
  sorted by `netReturnPerQtl` descending; when no rows match it returns
  `{ commodity, variety, count: 0, best: null, prices: [], unavailable: true }`.
- `history` buckets the stored prices by month: `{ id, commodity, monthKey,
  modalPrice, sampleCount }`, oldest first; empty list when nothing recorded.

### 7.2 Mandi markets (`/api/mandis`)

| Method | Path | Purpose | Query | Response |
| --- | --- | --- | --- | --- |
| GET | `/api/mandis` | List markets | `district, state, search` | `MandiMarket[]` |
| GET | `/api/mandis/:mandiId` | Get one market | — | `MandiMarket` |

### 7.3 Alias routes (`/api/mandi`) — used by the React client

The web `mandiService` calls these paths unchanged; they map onto the same
handlers and validation as §7.1.

| Method | Path | Maps to |
| --- | --- | --- |
| GET | `/api/mandi/rates` | list rates |
| POST | `/api/mandi/rates` | create rate |
| GET | `/api/mandi/history` | rate history |
| PATCH \| PUT | `/api/mandi/rates/:priceId` | update rate |
| DELETE | `/api/mandi/rates/:priceId` | delete rate |

(The alias namespace does **not** expose `compare` or `markets`.)

### 7.4 Live price ingestion — not implemented

`mandiService.ingestGovernmentPrice` is the boundary for a verified government
price source. It requires an explicit `verified: true` flag (otherwise 403) and
marks ingested rows `recordedByUserId: null`. **No live feed is connected** — the
API never fabricates a live price. Demonstration rows carry
`isDemonstration: true` and `source: "Demonstration data"`. Related screen: Mandi
Prices (`/mandi`).

---

## 8. Price Alerts

Implemented in `alertsController` / `alertsService`; consumed by `alertsService`
(frontend) as `/alerts` and `/alerts/history`.

| Method | Path | Purpose | Query / Body | Response |
| --- | --- | --- | --- | --- |
| GET | `/api/alerts` | List alerts | `enabled, cropName` | `Alert[]` |
| GET | `/api/alerts/history` | Trigger history | — | `AlertHistory[]` |
| GET | `/api/alerts/:alertId` | Get one | — | `Alert` |
| POST | `/api/alerts` | Create | `AlertInput` | `Alert` (201) |
| PATCH \| PUT | `/api/alerts/:alertId` | Update (partial) | `AlertInput` | `Alert` |
| DELETE | `/api/alerts/:alertId` | Delete | — | `{ deleted: true }` |

`AlertInput`:

```json
{
  "cropName": "Onion",
  "mandi": "Lasalgaon APMC",
  "condition": "above",
  "targetPrice": 2500,
  "enabled": true
}
```

`cropName` is required and `targetPrice` must be > 0; `condition` ∈
`above|below` (defaults `above`). Enable/disable is `PATCH|PUT` with
`{ "enabled": false }`.

`Alert` (`alertsService.toApi`): `{ id, cropName, mandi, condition, targetPrice,
currentPrice, enabled, lastTriggeredAt, lastTriggeredPrice, createdAt,
updatedAt }`.

`AlertHistory` (`notificationsService.history`): `{ id: "h-<alertId>", alertId,
cropName, mandi, condition, targetPrice, triggeredPrice, triggeredAt }` — built
from alerts that have triggered, newest first.

Behaviour:

- Listing alerts, and creating/updating one, (re-)evaluates it against the latest
  recorded price for that commodity, updating `currentPrice`. When the condition
  is met (`above`: price ≥ target, `below`: price ≤ target) the alert's
  `lastTriggeredAt`/`lastTriggeredPrice` are updated and an **in-app
  notification** is created (subject to the user's `notifyPriceAlerts`
  preference).
- `condition` semantics are inclusive.

**Push delivery — not implemented.** `notificationsService.sendPush` returns
`{ delivered: false, reason: "push-provider-not-configured" }` until Firebase
Cloud Messaging is configured and tested. The API never reports a push as
delivered. There is no endpoint to list notifications. Related screen: Price
Alerts (`/alerts`).

---

## 9. Dashboard

Implemented in `dashboardController` / `dashboardService`. All figures are
derived from the user's own crops and transactions. Every endpoint accepts the
optional query `season`, `from`, `to`, `limit`.

| Method | Path | Response |
| --- | --- | --- |
| GET | `/api/dashboard/overview` | `{ generatedAt, filters, totals, crops, transactionCounts, topCrops }` |
| GET | `/api/dashboard/transactions` | `{ totals, recent, count }` |
| GET | `/api/dashboard/crops` | `{ summary, crops }` |
| GET | `/api/dashboard/financial-performance` | `{ period, totals, monthlySeries, expenseBreakdown, seasonComparison, totalAreaAcres }` |

`overview` shape (verified in `dashboardService.overview`):

```json
{
  "generatedAt": "2026-12-28T...Z",
  "filters": { "season": null, "from": null, "to": null },
  "totals": { "income": 0, "expenses": 0, "netProfit": 0, "margin": 0 },
  "crops": { "total": 0, "active": 0, "totalAreaAcres": 0, "harvested": 0 },
  "transactionCounts": { "total": 0, "expenses": 0, "sales": 0 },
  "topCrops": [{ "cropId": "...", "name": "Onion", "season": "rabi", "income": 0, "expenses": 0, "net": 0, "margin": 0 }]
}
```

`transactions` returns `{ totals, recent, count }` where `recent` is the newest
`limit` rows (default 10, max 200). `crops` returns `{ summary, crops }` where
each crop carries a `financials: { income, expenses, net, margin }` block.
`financialPerformance` returns monthly series, expense breakdown and season
comparison.

> **Note.** The web **Dashboard page does not call these endpoints today** — it
> derives its figures client-side from `/crops` + `/transactions`. These
> endpoints exist for parity and mobile clients.

---

## 10. Profit Analysis

Implemented in `analyticsController` / `analyticsService`. All endpoints accept
`season`, `from`, `to`.

| Method | Path | Response |
| --- | --- | --- |
| GET | `/api/analytics/overview` | `{ filters, actual: { totalSales, totalExpenses, netProfit, profitMargin }, cropCount, transactionCount }` |
| GET | `/api/analytics/crops` | `{ crops: [{ cropId, name, variety, season, status, areaAcres, income, expenses, net, margin, profitable }] }` |
| GET | `/api/analytics/expenses` | `{ total, breakdown, byMonth }` |
| GET | `/api/analytics/trends` | `{ months: 6, series }` |
| GET | `/api/analytics/season-comparison` | `{ seasons }` |
| GET | `/api/analytics/reports` | `{ generatedAt, filters, summary, crops }` |

`reports.summary` = `{ totalSales, totalExpenses, netProfit, profitMargin,
cropCount, totalAreaAcres }`. All arithmetic lives in `financeService` (single
source of truth: Net Profit = Total Sales − Total Expenses; Profit Margin =
Net Profit / Total Revenue × 100, zero when there is no revenue).

> **Note.** The web **Profit Analysis page does not call these endpoints today**
> — it computes from `/crops` + `/transactions` client-side (see
> `frontend-web/src/utils/finance.js`). The endpoints exist for parity and
> mobile clients.

---

## 11. User Settings

Implemented in `usersController` / `usersService`. The profile is a **merged
view** of `users` + `farms` + `user_preferences`; writes are distributed to the
correct table.

| Method | Path | Purpose | Body | Response |
| --- | --- | --- | --- | --- |
| GET | `/api/users/me` | Get merged profile | — | `Profile` |
| PATCH \| PUT | `/api/users/me` | Update profile | `ProfileInput` (partial) | `Profile` |
| GET | `/api/users/me/preferences` | Get preferences | — | `Preferences` |
| PATCH \| PUT | `/api/users/me/preferences` | Update preferences | `PreferencesInput` | `Preferences` |
| POST | `/api/users/me/reset-demo` | Reset demonstration data | — | `{ success: true, message }` |

Alias routes (used by the React settings service):

| Method | Path |
| --- | --- |
| GET \| PATCH \| PUT | `/api/me/profile` |
| GET \| PATCH \| PUT | `/api/me/preferences` |
| POST | `/api/me/reset-demo` |

`ProfileInput` (all optional):

```json
{
  "name": "Vinay Deshmukh",
  "shortName": "Vinay",
  "mobile": "+91 98230 45120",
  "email": "vinay.deshmukh@khetbhav.in",
  "state": "Maharashtra",
  "district": "Nashik",
  "village": "Pimpalgaon Baswant",
  "avatarUrl": "",
  "primaryFarm": "Pimpalgaon Baswant",
  "totalLandAcres": 8.5,
  "language": "en",
  "theme": "light",
  "currency": "INR",
  "unit": "qtl",
  "notifications": { "inApp": true, "push": true, "priceAlerts": true, "weeklySummary": false }
}
```

`Profile` = `{ id, name, shortName, mobile, email, state, district, village,
avatarUrl, primaryFarm, totalLandAcres, language, theme, currency, unit,
notifications: { inApp, push, priceAlerts, weeklySummary } }`.

`Preferences` = `{ language, theme, currency, unit, notifications: {...},
updatedAt }`. Preferable field mappings: `language` ∈ `en|mr|hi`, `theme` ∈
`light|dark|system`, `currency` = `INR`, `unit` ∈ `qtl|kg|ton`. A client can
never change its own `id`/`firebaseUid`. `email` must be a valid address.

`POST …/reset-demo` clears the caller's crops, financial history, alerts and
notifications, then reseeds clearly labelled demonstration data when
`ENABLE_DEMO_SEED` is on. **Blocked in production (403).** It responds
`{ "success": true, "message": "Demonstration data reset." }`.

> **Note.** The current React settings service calls `/me/profile` and
> `/me/reset-demo`. The `/me/preferences` endpoints exist and are exercised by
> the backend test suite, but are not yet called by the web client.

---

## 12. Endpoint → screen map

| Endpoint group | Frontend service | Screen(s) |
| --- | --- | --- |
| `/crops*` | `cropsService` | My Crops, Dashboard, Profit Analysis |
| `/transactions*` | `diaryService` | Crop Diary, Dashboard, Profit Analysis |
| `/mandi/rates`, `/mandi/history` | `mandiService` | Mandi Prices, Dashboard |
| `/alerts*` | `alertsService` | Price Alerts, Sidebar badge |
| `/me/profile`, `/me/reset-demo` | `settingsService` | Settings, Header |

The Dashboard and Profit Analysis pages derive all figures client-side from the
crops and transactions services; they do not call `/api/dashboard` or
`/api/analytics`.

---

## 13. Implemented vs. not yet implemented

**Implemented**

- Health, token-authenticated crops / transactions / mandi prices / markets /
  alerts / user settings, plus dashboard and analytics aggregates (with alias
  routes for the exact paths the React client uses).
- Server-side derivation of sale `amount`, protected crop deletion, ownership
  enforcement (cross-user reads hidden as 404, cross-user writes 400, mandi rate
  edits by another recorder 403).
- Alert evaluation against stored prices, producing in-app notifications
  (persisted; no delivery channel).
- Demonstration seeding via `POST …/reset-demo`, labelled `isDemonstration` /
  `source`, blocked in production.

**Not yet implemented**

- Live government/market price ingestion (`ingestGovernmentPrice` exists but no
  feed is connected).
- FCM push (and any) notification delivery; no notification-list endpoint.
- Email/SMS delivery, password-based auth, refresh/logout, file upload
  (crop images / avatars).
- Web client consumption of the dashboard/analytics and preferences endpoints
  (the pages compute locally today).

---

## 14. Notes

- The client `ApiError` contract (`src/services/api/ApiError.js`) surfaces
  `status`, `code` (`NO_BASE_URL`, `HTTP_ERROR`, `TIMEOUT`, `NETWORK_ERROR`) and
  `details`; the backend envelope is compatible with it.
- Verified this session: the backend Jest suite is 8 suites / 68 tests with 0
  failures; frontend is 3 files / 50 tests with 0 failures; a 17-step HTTP
  workflow succeeded against a locally started backend and a CORS preflight from
  `http://localhost:5173` returned 204. Verification was HTTP/API-level (no
  browser automation).
