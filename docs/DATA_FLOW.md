# Data Flow

This document traces the data flow for the main user operations. For each operation it
shows the path through contexts, services and the data provider, and marks whether it
currently uses the **Express API over HTTP** (the default) or the **local mock
provider** (unit tests only).

Legend used in the diagrams:

- **HTTP (default)** — the operation routes through `apiClient` to the Express API
  (`VITE_DATA_PROVIDER=http`, the running default). The API persists via the repository
  layer (in-memory store by default, PostgreSQL/Supabase when configured).
- **Mock (tests)** — the same call routes to the in-browser mock provider and
  `localStorage` when `VITE_DATA_PROVIDER=mock` (set by `vite.config.js` for the test
  run).

## 1. Reading data on app start

Authentication is resolved once before render, then every collection is loaded once by
its provider when the app mounts.

```mermaid
sequenceDiagram
    participant Browser
    participant Main as main.jsx
    participant Auth as bootstrapAuth()
    participant App as App.jsx (providers)
    participant Ctx as Context (e.g. CropsContext)
    participant Svc as Service (cropsService)
    participant Api as apiClient
    participant API as Express API

    Browser->>Main: load module
    Main->>Auth: bootstrapAuth()
    Note over Auth: no-op for mock provider / Firebase enabled;<br/>otherwise POST /auth/dev-token → setAuthToken()
    Auth-->>Main: resolved
    Main->>App: render app
    App->>Ctx: provider mounts
    Ctx->>Ctx: status = "loading"
    Ctx->>Svc: list()
    alt VITE_DATA_PROVIDER = http (default)
        Svc->>Api: apiClient.get("/crops")
        Api->>API: GET /api/crops (Authorization: Bearer)
        API->>API: authenticate → service → repository
        API-->>Api: JSON array
        Api-->>Svc: items
    else VITE_DATA_PROVIDER = mock (tests)
        Svc->>Svc: simulate(() => store.all())
        Note over Svc: reads localStorage via storageAdapter
        Svc-->>Svc: items
    end
    Svc-->>Ctx: items
    Ctx->>Ctx: status = "ready" (or "error")
    Ctx-->>Browser: consumers re-render
```

`MandiContext` and `AlertsContext` each load two collections together with
`Promise.all([list(), listHistory()])`.

## 2. User authentication (startup)

There is no login screen. The app obtains a bearer token during startup and the backend
resolves the identity. Two modes exist; only the first is exercised in this environment.

```mermaid
sequenceDiagram
    participant App as React App (main.jsx)
    participant Auth as bootstrapAuth()
    participant Storage as storageAdapter (localStorage)
    participant Api as apiClient
    participant API as Express /auth/dev-token
    participant BE as Express authenticate

    alt mock provider OR VITE_FIREBASE_ENABLED = true
        App->>Auth: bootstrapAuth()
        Auth-->>App: null (mock no-op, or real Firebase token used downstream)
    else HTTP provider, dev auth (current dev default)
        App->>Auth: bootstrapAuth()
        Auth->>Storage: read "auth:dev-identity" (persisted once)
        Storage-->>Auth: { uid, email, name }
        Auth->>API: POST /api/auth/dev-token
        API-->>Auth: { token, tokenType: "Bearer", expiresInSeconds }
        Auth->>Api: setAuthToken(token)
        Note over Auth: refreshes a stale token before expiry
    end
    App->>Api: first data request
    Api->>BE: request + Authorization: Bearer <token>
    BE-->>Api: 200 payload (or 401 UNAUTHORIZED)
```

The production path (real Firebase ID token verified by the Admin SDK) is implemented
server-side but is **not configured with real credentials**; see
[AUTHENTICATION_AND_AUTHORIZATION.md](./AUTHENTICATION_AND_AUTHORIZATION.md).

## 3. Adding a crop

```mermaid
sequenceDiagram
    participant U as User
    participant Page as MyCropsPage
    participant Modal as CropFormModal
    participant Val as validateCrop
    participant Ctx as CropsContext.addCrop
    participant Svc as cropsService.create
    participant Api as apiClient
    participant API as Express /api/crops
    participant Toast as ToastContext

    U->>Page: click "Add Crop"
    Page->>Modal: open (conditional mount)
    U->>Modal: fill + submit
    Modal->>Val: validateCrop(values)
    alt invalid
        Val-->>Modal: errors → show field messages
    else valid
        Modal->>Ctx: addCrop(values)
        Ctx->>Svc: create(values)
        Svc->>Api: apiClient.post("/crops", values)
        Api->>API: POST (Bearer token) → validate → service → repository
        API-->>Api: created crop (201)
        Api-->>Svc: crop
        Svc-->>Ctx: crop
        Ctx->>Ctx: prepend to state
        Ctx->>Toast: success toast
        Page-->>U: crop appears in grid
    end
```

With the mock provider only the `Svc -> Api` step becomes
`simulate(() => store.insert(crop))`; the rest is identical.

## 4. Editing a crop

```mermaid
sequenceDiagram
    participant U as User
    participant Page as MyCropsPage
    participant Modal as CropFormModal
    participant Ctx as CropsContext.updateCrop
    participant Svc as cropsService.update
    participant API as Express /api/crops/:id

    U->>Page: click Edit on a crop
    Page->>Modal: open pre-filled
    U->>Modal: change values + submit
    Modal->>Ctx: updateCrop(id, values)
    Ctx->>Svc: update(id, values)
    Svc->>API: apiClient.put("/crops/" + id, values)
    API-->>Svc: updated crop
    Svc-->>Ctx: updated crop
    Ctx->>Ctx: replace in state
    Page-->>U: tile reflects new values
```

Because dashboard values are derived client-side, any open dashboard reflects the change
on the next render.

## 5. Adding an expense

```mermaid
sequenceDiagram
    participant U as User
    participant Page as CropDiaryPage
    participant Modal as TransactionFormModal
    participant Val as validateExpense
    participant Ctx as DiaryContext.addTransaction
    participant Svc as diaryService.create
    participant API as Express /api/transactions

    U->>Page: click "Add Expense"
    Page->>Modal: open (initialType = expense)
    U->>Modal: fill + submit
    Modal->>Val: validateExpense(values)
    Val-->>Modal: ok or errors
    Modal->>Ctx: addTransaction(values)
    Ctx->>Svc: create(values)
    Svc->>API: apiClient.post("/transactions", values)
    API-->>Svc: created expense
    Ctx->>Ctx: prepend to state
    Ctx->>U: toast.expenseAdded
```

## 6. Recording a crop sale

```mermaid
sequenceDiagram
    participant U as User
    participant Modal as TransactionFormModal
    participant Val as validateSale
    participant Svc as diaryService.create
    participant API as Express /api/transactions

    U->>Modal: enter quantity, unit, pricePerUnit
    Modal->>Modal: preview saleTotal = multiplyCurrency(quantity, pricePerUnit)
    U->>Modal: submit
    Modal->>Val: validateSale(values)
    Val-->>Modal: ok or errors
    Modal->>Svc: create(values with type=income)
    Svc->>Svc: amount = multiplyCurrency(quantity, pricePerUnit)
    Svc->>Svc: categoryId = "crop-sale"
    Svc->>API: apiClient.post("/transactions", values)
    Note over Svc,API: the entered amount is ignored for sales — always derived
    Note over API: the server derives the sale amount the same way
```

## 7. Updating dashboard calculations

There is no separate update step — the Dashboard page derives its figures client-side at
render time from crops and transactions. It does **not** call `/api/dashboard/*`.

```mermaid
sequenceDiagram
    participant Ctx as Crops / Diary Context
    participant Dash as DashboardPage
    participant Fin as src/utils/finance.js
    participant UI as StatCards / Chart / Cards / Table

    Ctx->>Dash: state change re-renders
    Dash->>Fin: computeTotals(transactions)
    Dash->>Fin: computeTotalArea(crops)
    Dash->>Fin: computeMonthlySeries(transactions, 6)
    Dash->>Fin: computeCropProfitability(activeCrops, transactions)
    Fin-->>Dash: derived numbers
    Dash->>UI: pass computed values
    UI-->>UI: re-render with new figures
```

Consequence: any mutation to crops or transactions instantly changes dashboard numbers,
chart, crop cards and the mandi snapshot. The dedicated backend endpoints
(`/api/dashboard/overview`, `/transactions`, `/crops`, `/financial-performance`) exist
and are tested, but are intended for the mobile app / other consumers.

## 8. Comparing mandi prices

```mermaid
sequenceDiagram
    participant U as User
    participant Page as MandiPricesPage
    participant Ctx as MandiContext
    participant Svc as mandiService
    participant API as Express /api/mandi/rates
    participant Fin as src/utils/finance.js

    U->>Page: select commodity / filters
    Page->>Ctx: (rates + history already loaded via Promise.all)
    Ctx->>Svc: list() and listHistory()
    Svc->>API: GET /mandi/rates, GET /mandi/history
    API-->>Svc: rates (each carries netReturnPerQtl) + history
    Page->>Fin: computeMandiNetReturn({ modalPrice, transportCostPerQtl }) per row (as needed)
    Fin-->>Page: modalPrice − transportCostPerQtl
    Page-->>U: comparison table + summary cards
    Note over Page: rows with isDemonstration=true are read-only (demo badge)
    U->>Page: (optional) add manual price
    Page->>Ctx: addRate(values)
    Ctx->>Svc: create
    Svc->>API: POST /mandi/rates → source="Manual entry", isDemonstration=false
```

## 9. Creating a price alert

```mermaid
sequenceDiagram
    participant U as User
    participant Page as PriceAlertsPage
    participant Modal as AlertFormModal
    participant Val as validateAlert
    participant Ctx as AlertsContext.addAlert
    participant Svc as alertsService.create
    participant API as Express /api/alerts

    U->>Page: click "Add Alert"
    Page->>Modal: open (conditional mount)
    U->>Modal: fill target + condition + submit
    Modal->>Val: validateAlert(values)
    Val-->>Modal: ok or errors
    Modal->>Ctx: addAlert(values)
    Ctx->>Svc: create(values)
    Svc->>API: POST /alerts
    API-->>Svc: created alert
    Page-->>U: alert card appears; sidebar badge updates
    Note over API: the server evaluates alerts against stored prices and records<br/>in-app notifications; push delivery is NOT performed
```

## 10. Generating profit analysis / report

```mermaid
sequenceDiagram
    participant U as User
    participant Page as ProfitAnalysisPage
    participant Fin as src/utils/finance.js
    participant Rep as src/utils/report.js
    participant Browser as Browser download

    U->>Page: open /analytics
    Page->>Fin: computeTotals(transactions)
    Page->>Fin: computeCropProfitability(crops, transactions)
    Page->>Fin: computeExpenseBreakdown(transactions, EXPENSE_CATEGORIES)
    Page->>Fin: computeSeasonComparison(crops, transactions, SEASONS)
    Fin-->>Page: all series + totals
    Page-->>U: KPIs, breakdown bars, comparison panels
    U->>Page: click "Download report"
    Page->>Rep: buildCsv(sections)
    Rep-->>Page: csv string
    Page->>Rep: downloadTextFile(name, csv)
    Rep->>Browser: Blob + anchor click (UTF-8 BOM)
```

Like the dashboard, this page computes everything client-side; it does not call
`/api/analytics/*`.

## 11. Operation → storage map

| Operation | Today (default: HTTP) | Mock provider (tests) |
| --- | --- | --- |
| Load collections | `GET /crops`, `/transactions`, `/mandi/rates`, `/mandi/history`, `/alerts`, `/alerts/history`, `/me/profile` | Mock store + `localStorage` |
| Add / edit / delete crop | `POST`, `PUT/DELETE /crops/:id` | Mock store |
| Add / edit / delete transaction | `POST`, `PUT/DELETE /transactions/:id` | Mock store |
| Add / edit / delete manual rate | `POST`, `PUT/DELETE /mandi/rates/:id` | Mock store |
| Add / edit / delete alert | `POST`, `PUT/DELETE /alerts/:id` | Mock store |
| Update profile / preferences | `PUT /me/profile` | Mock store |
| Reset demo data | `POST /me/reset-demo` (seeds labelled demonstration data) | `resetAllStores()` re-seeds |
| Totals / charts / breakdowns | Client-side (`src/utils/finance.js`) | Client-side (`src/utils/finance.js`) |
| CSV report | Client-side download | Client-side download |
| Auth token | `POST /auth/dev-token` (local) / Firebase ID token (production) via `bootstrapAuth()` | None (no-op) |

## 12. Notes

- The running application uses the HTTP provider by default; switching to `mock`
  changes only the service implementation — contexts, pages and utilities are unchanged.
- The mock provider adds `MOCK_LATENCY_MS` delay so loading states are exercised.
- `simulate()` rejects if the wrapped computation throws; contexts catch that and set
  `status = 'error'`, which pages render as `ErrorState`.
- On the HTTP path, `apiClient` throws an `ApiError` (codes `NO_BASE_URL`,
  `HTTP_ERROR`, `TIMEOUT`, `NETWORK_ERROR`); contexts treat it the same way and surface
  the error state.
