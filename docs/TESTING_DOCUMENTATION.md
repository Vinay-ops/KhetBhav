# Testing Documentation

KhetBhav has **two** automated test suites plus a scripted runtime (HTTP-level)
verification:

| Suite | Location | Runner | Verified result |
| --- | --- | --- | --- |
| Backend API | `khetbhav-backend/tests/` | Jest + Supertest | **8 suites, 68 tests, 0 failures** |
| Frontend | `khetbhav-web/frontend-web/src/**/__tests__/` | Vitest | **3 files, 50 tests, 0 failures** |

The backend tests run entirely against the **in-memory repository driver** with **dev
authentication**, so no PostgreSQL, no Firebase and no network are required. The
frontend tests run against the **mock data provider** (forced by `vite.config.js`).

## 1. How to run

```bash
# Backend
cd khetbhav-backend
npm install
npm test          # jest --runInBand
npm run test:watch

# Frontend
cd khetbhav-web/frontend-web
npm install
npm test          # vitest run
npm run test:watch
```

Never point the destructive reset/demo-seed paths at production data. The backend is
configured for tests by `tests/setup.js` (`NODE_ENV=test`, `DATABASE_DRIVER=memory`,
`AUTH_MODE=dev`, `ALLOW_DEV_AUTH=true`, `ENABLE_DEMO_SEED=true`), and the in-memory
database is reset before every test for isolation.

## 2. Backend test suite (Jest + Supertest)

### 2.1 Framework

| Aspect | Value |
| --- | --- |
| Runner | Jest 30 (`jest --runInBand`) |
| HTTP driving | Supertest 7 (in-process `createApp()`) |
| Environment | `node` |
| Setup | `tests/setup.js` (`setupFilesAfterEnv`) |
| Database | in-memory driver (reset per test) |
| Auth | dev tokens signed with a fixed test secret (`authHeader(uid)` helper) |

`tests/setup.js` fixes the environment, exposes a `global.authHeader(uid)` helper that
mints a bearer dev token, and calls `resetDb()` in `beforeEach` so each test starts from
an empty store.

### 2.2 Test files and counts

| File | Focus | Tests |
| --- | --- | --- |
| `auth.test.js` | Auth middleware + account state | 6 |
| `crops.test.js` | Crop CRUD, filters, deletion policy | 8 |
| `isolation.test.js` | Cross-user data isolation | 5 |
| `transactions.test.js` | Expenses + sales (Crop Diary) | 9 |
| `mandi.test.js` | Mandi markets & prices | 10 |
| `alerts.test.js` | Price alerts | 8 |
| `analytics.test.js` | Dashboard aggregations + Profit Analysis | 14 |
| `settings.test.js` | Profile, preferences, reset-demo | 8 |
| **Total** | | **68 (8 suites)** |

### 2.3 Coverage by area (read from the tests)

**Authentication & authorization (`auth.test.js`)**
- `/health` is public (200, `status: "ok"`).
- A protected route without a bearer token → 401 (`UNAUTHORIZED`).
- A malformed token → 401.
- `POST /api/auth/dev-token` issues a token that authenticates a subsequent request
  (`GET /api/users/me` returns the same email).
- The same identity always maps to the same local user.
- A disabled account → 403 (`FORBIDDEN`).

**Crops (`crops.test.js`)**
- Create → 201 with a generated UUID.
- Missing name → 400 with a field detail; invalid season → 400.
- List, `season` filter and `search` filter.
- PATCH update (status + area).
- Malformed id → 400; missing id → 404.
- Delete without financial history → 200.
- Delete **with** financial history → 409 with `requiresConfirmation: true`; then
  `?force=true` → 200 and removes the dependent transactions.

**Cross-user isolation (`isolation.test.js`)**
- One user cannot read/update/delete another user's crop (all → 404).
- A user's list contains only their own crops.
- A user cannot attach a transaction to another user's crop → 400 with a `cropId` detail.
- Transactions are isolated between users (foreign read → 404; foreign list empty).
- Alerts are isolated between users (foreign read/delete → 404).

**Transactions / Crop Diary (`transactions.test.js`)**
- Record an expense; record a sale with `amount = quantity × price` (12 × 4480 = 53760)
  and `categoryId = "crop-sale"`.
- Reject an expense without an amount and a sale without a quantity.
- Reject an unknown `type`.
- Filter by `type` and by a `from`/`to` date range.
- Update an expense amount; recompute a sale total when quantity changes.
- Change a sale into an expense without leaking sale fields (`quantity` removed).
- `GET /api/transactions/summary` returns income/expenses/net/margin (margin 50).
- Delete a transaction (subsequent fetch → 404).

**Mandi markets & prices (`mandi.test.js`)**
- Record a price and derive min/max (2160/2640 from modal 2400) and
  `netReturnPerQtl` (2250 = 2400 − 150); `source = "Manual entry"`,
  `isDemonstration = false`.
- Reject a missing mandi name and a non-positive modal price.
- Filter by commodity, by `minPrice`, and by free-text `search`.
- Compare across mandis and return the best net return (B nets 2200/qtl vs A 1900).
- Comparison for a commodity with no data returns `count: 0`, `unavailable: true`,
  `best: null`.
- Monthly history buckets average the stored modal prices per commodity/month.
- `GET /api/mandis` lists markets derived from recorded prices.
- Only the recorder may edit or delete a manual price (other user → 403); the recorder
  update recomputes `netReturnPerQtl`.
- Malformed id → 400; missing id → 404.
- Recording a price re-evaluates matching alerts (`currentPrice`, `lastTriggeredAt`,
  `lastTriggeredPrice`, and one history row).

**Price alerts (`alerts.test.js`)**
- Create returns normalised fields (`enabled: true`, `lastTriggeredAt: null`).
- Reject a missing commodity and a non-positive target.
- List + `enabled`/`cropName` filters.
- Update target price and condition.
- Alert **triggers** when the market meets the condition (records a history entry).
- Alert does **not** trigger when the condition is unmet (`lastTriggeredAt: null`).
- Delete an alert; malformed id → 400, missing id → 404.

**Dashboard + Profit Analysis (`analytics.test.js`)**
- Uses a scenario: Crop A (rabi, growing, 5 ac) seeds 1000 + labour 500, sale 10×300;
  Crop B (kharif, harvested, 3 ac) sale 5×200 → income 4000, expenses 1500, net 2500,
  margin 62.5%.
- Dashboard `overview`: totals, `crops.total/active/harvested/totalAreaAcres`,
  `transactionCounts`, `topCrops` (top crop = Wheat, net 1500).
- `overview` for a user with no data → all zeros.
- `overview?season=rabi` scopes totals.
- `transactions?limit=2` returns totals + a limited recent list.
- Dashboard `crops` returns per-crop `financials`.
- `financial-performance` returns `monthlySeries` (6), `expenseBreakdown`,
  `seasonComparison`.
- Analytics `overview` returns canonical actual figures.
- Profit margin is `0` when there is no revenue (only expenses).
- `analytics/crops` ranks crops and sets the `profitable` flag.
- `analytics/expenses` sums the breakdown to the total (seeds 1000, 66.67%) and `byMonth`
  length 6.
- `analytics/trends` → 6 months / 6 points.
- `analytics/season-comparison` → 3 seasons (kharif revenue 1000).
- `analytics/reports` → printable per-crop summary.
- Invalid `season` → 400.

**Settings (`settings.test.js`)**
- Default profile derived from the verified identity (email, name, `primaryFarm`,
  `totalLandAcres`, language `en`, theme `light`, notification defaults).
- Update profile fields and read them back.
- Update preferences (language/theme) reflected in the profile.
- Update notification preferences.
- Reject an invalid email and an unknown language → 400.
- `/me` aliases resolve to the same profile/preferences.
- A user only ever writes to their own record.
- `POST /api/me/reset-demo` clears and repopulates labelled demo data
  (5 crops, 17 transactions, 6 demonstration rates with `source: "Demonstration data"`).

## 3. Frontend test suite (Vitest)

### 3.1 Framework

| Aspect | Value |
| --- | --- |
| Runner | Vitest 5.1.2 |
| Environment | `jsdom` |
| Globals | enabled |
| Config | `vite.config.js` → `test: { environment: 'jsdom', globals: true, include: ['src/**/*.{test,spec}.{js,jsx}'], env: { VITE_DATA_PROVIDER: 'mock' } }` |
| Commands | `npm test` (`vitest run`), `npm run test:watch` (`vitest`) |

`vite.config.js` forces `VITE_DATA_PROVIDER=mock` for tests, so the suite never depends
on a running backend. (The running application uses the HTTP provider by default.)

### 3.2 Test files and counts

| File | Focus | Tests |
| --- | --- | --- |
| `src/utils/__tests__/validation.test.js` | Form validators | 17 |
| `src/utils/__tests__/finance.test.js` | Financial calculations + numeric helpers | 26 |
| `src/services/__tests__/crud.test.js` | Service-layer CRUD + sale derivation | 7 |
| **Total** | | **50 (3 files)** |

### 3.3 Coverage by area

**`finance.test.js` (26)**
- Numeric helpers: `toSafeNumber` (invalid → 0, never `NaN`); `roundCurrency` avoids
  drift (`0.1+0.2 → 0.3`, `1.005 → 1.01`).
- `computeTotals` splits expenses/income/net; empty and `null` → zeros.
- `computeNetProfit` / `computeProfitMargin` (loss preserved; empty → 0; zero revenue → 0;
  loss → negative margin).
- Unit calculations: `convertQuantity` (ton→qtl=10, kg→qtl=1, qtl→kg=200);
  `normalizePricePerQuintal` (₹30/kg → ₹3000/q; ₹2450/q → 2450; ₹2450/ton → 245); unknown
  units return the input unchanged.
- Mandi estimated earnings (`gross`/`transport`/`otherCosts`/`net`; empty → zeros);
  `computeMandiNetReturn` (2450 − 85 = 2365; empty → 0).
- Crop financials roll-up, `computeCropProfitability` (incl. a loss), `computeTotalArea`,
  `groupTransactionsByCrop`.
- Expense breakdown (percentages; categories with no spend excluded).
- Monthly series (fixed 6-bucket window ending at the latest transaction month; empty
  list → 6 zero buckets).
- Season comparison (per-season investment/revenue/profit incl. a zero season;
  single-season totals).
- `profitVariant` (`success`/`error`/`neutral`).

**`validation.test.js` (17)**
- `validateCrop` (complete crop accepted; empty → all required keys; harvest-before-sowing;
  unrealistic area).
- `validateExpense` (non-positive amount rejected; crop + category required).
- `validateSale` (positive quantity/price and unit required).
- `validateAlert` (commodity/mandi/condition/positive target required).
- `validateMandiPrice` (max < min rejected; modal required).
- `validateProfile` (invalid email/mobile rejected; name required).

**`crud.test.js` (7)** — exercises the **real service layer over the mock provider**:
- `cropsService` create → list → get → update → remove.
- `diaryService` sale `amount = quantity × price` (10 × 2450 = 24500) and
  `categoryId = "crop-sale"`; expense amount stored as entered and removed cleanly; sale
  amount recomputed on quantity/price change (5 × 2000 = 10000).
- `alertsService` create (enabled) → disable → remove; seeded alert history is a
  non-empty array.
- `settingsService` `getProfile` returns a name; `updateProfile` merges without dropping
  fields.

## 4. Verified results

| Suite | Command | Result |
| --- | --- | --- |
| Backend | `npm test` (in `khetbhav-backend`) | 8 suites, 68 tests passed, 0 failures |
| Frontend | `npm test` (in `frontend-web`) | 3 files, 50 tests passed, 0 failures |

Tests are not a guarantee of future runs; re-run them after any change.

## 5. Runtime / E2E verification performed

A scripted, **HTTP-level** end-to-end workflow was run this session:

1. Started the backend (`npm start`) with the in-memory driver and dev auth.
2. Started the Vite dev server.
3. A 17-step HTTP workflow succeeded: health → issue dev token → `GET /users/me` →
   create crop → create expense → create sale (amount = qty × price = 24000) →
   dashboard overview → analytics overview → create mandi rate (derived min 2160 /
   max 2640) → mandi list/history → create alert → update profile → reset-demo
   (seeding 5 crops / 17 transactions / 6 rates / 3 alerts) → analytics report.
4. A CORS preflight from `http://localhost:5173` returned **204**.

**Limitation (stated honestly):** no browser-automation tool was available, so
**page-by-page UI clicking was NOT performed**. Verification was HTTP/API-level plus the
Vite dev server serving the application shell. Component rendering, client-side form
behaviour, modals and toasts remain unverified by automation.

## 6. Test types present

| Type | Backend | Frontend |
| --- | --- | --- |
| Unit tests | partly (services exercised via HTTP) | Yes (`finance`, `validation`) |
| Integration / API tests | Yes (Supertest over the real app) | Yes (`crud` services + mock store) |
| Component tests | No | No |
| Browser E2E tests | No | No |

## 7. Known gaps

- **No component/UI interaction tests** — pages, modals, forms, validation display,
  toasts and confirmation dialogs are not rendered or asserted.
- **No browser E2E suite** — no Playwright/Cypress; end-to-end verification is
  HTTP-level (see §5).
- **Postgres driver is not integration-tested** — the suite runs on the in-memory driver;
  the `postgres` repository implementation has not been exercised against a live database.
- **Firebase auth path is untested** — tests use dev tokens; the Firebase verification
  branch has no automated coverage.
- **No coverage reporting** — no coverage script or thresholds configured.
- **Push notifications** — `sendPush` returns `delivered: false`
  (`push-provider-not-configured`); there is nothing to test until FCM is wired.
