# Business Logic

This document records the business rules and calculations the KhetBhav platform
actually performs. The **canonical** home for money maths is the backend service
`khetbhav-backend/src/services/financeService.js`; the API is the single source of
truth so that the web client and any future mobile client agree. The React web app
keeps an equivalent implementation in `frontend-web/src/utils/finance.js` for
client-side rendering, and the two are deliberately kept identical.

> Status. A full Node.js + Express backend is **implemented**. The React app talks to
> the real API over HTTP by default (`VITE_DATA_PROVIDER=http`). The formulas below are
> taken from the implemented backend services and cross-referenced against the
> equivalent frontend `finance.js` utilities.

## 1. Numeric foundation

Shared helpers live in the backend `src/utils/numbers.js` and the frontend
`src/utils/number.js` (they mirror each other).

### 1.1 `toSafeNumber(value, fallback = 0)`

Coerces any input to a finite number. Strings are parsed (thousands separators are
stripped on the backend); `null`, `undefined`, `''`, `NaN` and non-numeric strings
resolve to `fallback` (default `0`). This is why calculations never produce `NaN`.

### 1.2 `roundCurrency(value, precision = 2)`

```text
roundCurrency(n) = Math.round((n + Number.EPSILON) × 10^precision) / 10^precision
```

Rounds to 2 decimals (default) while eliminating floating-point drift.

### 1.3 `multiplyCurrency(a, b)`

```text
multiplyCurrency(a, b) = roundCurrency(toSafeNumber(a) × toSafeNumber(b))
```

### 1.4 Others

- `sumBy(items, selector)` — sums `toSafeNumber(selector(item))` over the list.
- `convertQuantity(quantity, fromUnit, toUnit)` — kg-based conversion (see §3).

## 2. Core financial rules

Formulas explicitly implemented in `financeService.js` (and mirrored in the frontend).

### 2.1 Total expenses, income and net (`computeTotals`)

```text
expenses = roundCurrency( Σ toSafeNumber(amount) for type == "expense" )
income   = roundCurrency( Σ toSafeNumber(amount) for type == "income"  )
net      = roundCurrency( income − expenses )
count    = number of transactions in the list
```

- Input: any transaction array. Non-array input is treated as `[]`.
- Output: `{ expenses, income, net, count }`.
- Empty list → all zeros. `net` is signed (a loss is negative).

### 2.2 Net profit (`computeNetProfit`)

```text
Net Profit = Total Sales (income) − Total Expenses
computeNetProfit(revenue, expenses) = roundCurrency( revenue − expenses )
```

### 2.3 Profit margin (`computeProfitMargin`)

```text
Profit Margin (%) = (Net Profit / Total Revenue) × 100
computeProfitMargin(revenue, profit) = revenue == 0 ? 0 : roundCurrency((profit / revenue) × 100)
```

- **Zero-revenue rule**: returns `0` (not `Infinity`/`NaN`) when revenue is `0`.

### 2.4 Crop financials (`computeCropFinancials` / `computeCropProfitability`)

For a crop, filter transactions by `cropId === crop.id`, then:

```text
{ ...computeTotals(cropTx), cropId, margin: computeProfitMargin(income, net) }
```

`computeCropProfitability(crops, transactions)` maps every crop to
`{ crop, ...computeCropFinancials(crop, transactions) }`.

### 2.5 Expense breakdown (`computeExpenseBreakdown`)

```text
total           = roundCurrency( Σ amount for type == "expense" )
categoryAmount  = roundCurrency( Σ amount for type == "expense" and categoryId == id )
categoryPercent = total > 0 ? roundCurrency((categoryAmount / total) × 100) : 0
```

- Rows with `categoryAmount <= 0` are removed.
- Remaining rows are sorted descending by `amount`.
- Categories are enumerated from `EXPENSE_CATEGORIES` (`seeds`, `fertilizers`,
  `pesticides`, `labour`, `irrigation`, `machinery`, `transportation`, `other`).

### 2.6 Monthly series (`computeMonthlySeries`) — rolling window

```text
1. Determine the window end: the latest parseable transaction date, else today.
2. listRecentMonths(endDate, count = 6) builds `count` buckets {key:"YYYY-MM", year, month}
   ending at that month (inclusive).
3. For each bucket, select transactions whose month key === bucket.key and compute
   computeTotals over them.
```

```text
bucket = { key, year, month, income, expenses, profit }
```

The default window is **6 months** (rolling). Service callers pass `6` explicitly.

### 2.7 Season comparison (`computeSeasonComparison`)

Computed across **all three seasons** — `SEASONS = ['kharif', 'rabi', 'zaid']`:

```text
for each seasonId in SEASONS:
  seasonCrops = crops.filter(c => c.season === seasonId)
  cropIds     = set of those crop ids
  seasonTx    = transactions.filter(t => cropIds.has(t.cropId))
  totals      = computeTotals(seasonTx)
  result      = { seasonId, cropCount, areaAcres,
                  investment: totals.expenses, revenue: totals.income,
                  profit: totals.net, margin: computeProfitMargin(revenue, profit) }
```

Seasons with no matching crops appear with zero values.

### 2.8 Season totals (`computeSeasonTotals`)

Same filtering for a single season, returning
`{ ...totals, margin, activeCrops, cropCount, areaAcres }`, where `activeCrops` counts
crops whose `cultivationStatus !== 'harvested'`.

### 2.9 Total cultivated area (`computeTotalArea`)

```text
totalArea = roundCurrency( Σ toSafeNumber(crop.areaAcres) )
```

### 2.10 Estimated mandi net earnings (`computeEstimatedNetEarnings`)

```text
Estimated Net Earnings = Expected Sale Value − Transport Cost − Other Selling Costs
gross     = roundCurrency( quantity × pricePerUnit )
transport = roundCurrency( quantity × transportCostPerUnit )
other     = roundCurrency( otherCosts )
net       = roundCurrency( gross − transport − other )
```

**Unit rule**: `quantity` and `pricePerUnit` must already share the same unit; callers
normalise with `convertQuantity` when they differ.

### 2.11 Mandi net return per quintal (`computeMandiNetReturn`)

```text
netReturnPerQtl = roundCurrency( modalPrice − transportCostPerQtl )
```

The mandi API derives this for every rate (`netReturnPerQtl` in the response).

## 3. Unit normalisation (kg-based)

`UNITS` in `src/constants/index.js` (mirrored by the frontend):

| id | `toKg` |
| --- | --- |
| `qtl` | 100 |
| `kg` | 1 |
| `ton` | 1000 |

### 3.1 `normalizePricePerQuintal(pricePerUnit, unitId)`

```text
factor     = UNITS[unitId] ?? UNITS.qtl      // fall back to quintal (100)
perKg      = toSafeNumber(pricePerUnit) / factor
perQuintal = roundCurrency( perKg × 100 )
```

**Purpose**: mandi prices are always quoted per quintal, so a price expressed in any
unit is normalised to per-quintal for comparison. (Frontend equivalent resolves the
unit via `getUnit`, which also falls back to the default unit.)

### 3.2 `convertQuantity(quantity, fromUnit, toUnit)`

Frontend (kg base via unit descriptors):

```text
convertQuantity = roundCurrency((value × from.toKg) / to.toKg)
```

Backend (kg-base factor table): `(value × fromFactor) / toFactor`. Unknown units fall
back to a factor of 1 (returning the value unchanged, never `NaN`).

## 4. Sale amount derivation (critical rule)

Implemented server-side in `src/services/transactionsService.js`. Expenses and sales are
stored in separate tables but exposed through one unified transaction shape (`type`
distinguishes them); the two can never be mixed.

```text
insertSale:  amount = multiplyCurrency(quantity, pricePerUnit)   // always derived
             categoryId = SALE_CATEGORY_ID ("crop-sale")
             unit defaults to "qtl"; buyer defaults to mandi
insertExpense: amount = roundCurrency(toSafeNumber(payload.amount)) // as entered
             categoryId defaults to "other"
```

- A sale's `amount` **can never be set directly by the client**; it is always
  `quantity × pricePerUnit`. This is what keeps the ledger from drifting away from the
  entered figures.
- Editing a sale's `quantity` or `pricePerUnit` re-derives `amount` on the server.
- Changing a transaction's `type` moves the record to the other table and strips the
  fields that do not belong (e.g. a sale moved to an expense no longer carries
  `quantity`/`pricePerUnit`).

## 5. Mandi rate normalisation (`src/services/mandiService.js`)

```text
modal               = roundCurrency(toSafeNumber(modalPrice))
minPrice            = roundCurrency(toSafeNumber(minPrice)  || round(modal × 0.9))
maxPrice            = roundCurrency(toSafeNumber(maxPrice)  || round(modal × 1.1))
variety             = given or "Local"
transportCostPerQtl = roundCurrency(toSafeNumber(transportCostPerQtl))
priceDate           = given, else today
```

- If min/max are absent they are derived as ±10% of the modal price.
- User-created rates are always `source = "Manual entry"` and `isDemonstration = false`.
- Demonstration seeding (`seedDemonstration`) uses `source = "Demonstration data"` and
  `isDemonstration = true`.
- The government ingestion boundary (`ingestGovernmentPrice`) refuses to run unless the
  caller supplies `verified: true`; it never fabricates a live price.

## 6. Alert evaluation and notifications

Implemented in `src/services/notificationsService.js` and driven by `alertsService.js`.

### 6.1 Trigger test (`isTriggered`)

```text
target <= 0                                  → false
condition == "below"  → currentPrice <= targetPrice
otherwise (above)     → currentPrice >= targetPrice
```

- Conditions are `ALERT_CONDITIONS = ['above', 'below']`.

### 6.2 Evaluation (`evaluateAlert`)

```text
price        = latest recorded modal price for (cropName, mandi), if any
currentPrice = price ? price.modalPrice : alert.currentPrice
if triggered:
   update alert { currentPrice, lastTriggeredAt = now, lastTriggeredPrice = currentPrice }
   if user's notifyPriceAlerts preference is on:
       create a notification of type PRICE_ALERT_TRIGGERED
```

- Alerts are re-evaluated when the alert list is read (enabled alerts only), when an
  alert is created or edited, and when a new mandi price is recorded for the commodity.

### 6.3 Push delivery

**Push delivery is NOT implemented.** `notificationsService.sendPush(userId, notification)`
returns:

```json
{ "delivered": false, "reason": "push-provider-not-configured" }
```

In-app notifications are persisted and returned by the API; push is a documented no-op
until Firebase Cloud Messaging is configured and verified.

## 7. User provisioning and reset (`src/services/usersService.js`)

- `provisionUser(identity)` — called on every authenticated request. On first sight of a
  verified identity it creates the `users` row **plus a default farm** (`My Farm`) and
  **default preferences** (`DEFAULT_PREFERENCES`); it keeps the local email in step with
  the provider afterwards. It is cheap when the record already exists.
- `getProfile(userId)` — merges `users` + primary `farms` row + `user_preferences` into a
  single profile shape, distributing writes back to the correct table.
- `resetUserData(userId)` — removes the user's `expenses`, `sales`, `crops`,
  `cropSeasons`, `priceAlerts` and `notifications`.

`DEFAULT_PREFERENCES` = `{ language: 'en', theme: 'light', currency: 'INR', unit: 'qtl',
notifyInApp: true, notifyPush: true, notifyPriceAlerts: true, notifyWeeklySummary: false }`.

## 8. Crop deletion policy (`src/services/cropsService.js`)

Financial history is **never** silently deleted.

```text
counts = { expenses: count(cropId), sales: count(cropId) }
hasHistory = counts.expenses > 0 || counts.sales > 0

if hasHistory and not force:
    → 409 CONFLICT
      details = { cropId, expenses, sales, requiresConfirmation: true }
if hasHistory and force:
    → remove expenses, sales, cropSeasons, then the crop
      returns { deleted: true, removedTransactions: counts }
otherwise:
    → remove cropSeasons and the crop
```

Deleting a crop with `?force=true` removes its dependents too; without it the API
returns `409` and the client must confirm.

## 9. Service surfaces

### 9.1 Dashboard (`src/services/dashboardService.js`)

| Endpoint | Exposes |
| --- | --- |
| `GET /api/dashboard/overview` | `totals` (`income`, `expenses`, `netProfit`, `margin`), `crops` (`total`, `active`, `harvested`, `totalAreaAcres`), `transactionCounts` (`total`, `expenses`, `sales`), `topCrops` (top 5 by net) |
| `GET /api/dashboard/transactions` | `totals`, `recent` (sorted, `limit` default 10, max 200), `count` |
| `GET /api/dashboard/crops` | `summary` + per-crop `financials` (`income`, `expenses`, `net`, `margin`) |
| `GET /api/dashboard/financial-performance` | `totals`, `monthlySeries` (6 months), `expenseBreakdown`, `seasonComparison` (all crops), `totalAreaAcres` |

All accept optional `season`, `from`, `to` (and `limit` for transactions).

### 9.2 Analytics / Profit Analysis (`src/services/analyticsService.js`)

| Endpoint | Exposes |
| --- | --- |
| `GET /api/analytics/overview` | `actual` (`totalSales`, `totalExpenses`, `netProfit`, `profitMargin`), `cropCount`, `transactionCount` |
| `GET /api/analytics/crops` | per-crop row ranked by net, with a `profitable` flag (`net >= 0`) |
| `GET /api/analytics/expenses` | `total`, `breakdown`, `byMonth` (6 months) |
| `GET /api/analytics/trends` | `{ months: 6, series }` |
| `GET /api/analytics/season-comparison` | `seasons` (all three) |
| `GET /api/analytics/reports` | `summary` + per-crop rows |

Actual (recorded) figures and estimated figures are returned separately and never summed.

## 10. Validation rules

### 10.1 Server-side (Zod schemas in `src/validators/`)

| Schema | Key rules |
| --- | --- |
| `createCropSchema` | `name` required (≤ 120); `season` ∈ {kharif,rabi,zaid}; `cultivationStatus` ∈ {planned,sown,growing,harvested}; `areaAcres` ≥ 0; dates ISO; unknown keys stripped |
| `createTransactionSchema` | Discriminated on `type`: **expense** requires `amount` > 0 + `description`; **income** requires `quantity` > 0 and `pricePerUnit` > 0; `date` ISO |
| `createRateSchema` | `mandi` + `commodity` required; `modalPrice` > 0; optional min/max/transport/distance ≥ 0 |
| `createAlertSchema` | `cropName` required; `targetPrice` > 0; `condition` ∈ {above,below} |
| `updateProfileSchema` | `email` valid; `language` ∈ {en,mr,hi}; `theme` ∈ {light,dark,system}; `totalLandAcres` ≥ 0 |
| common | `idParam` must be a UUID; dates must match `YYYY-MM-DD` |

### 10.2 Client-side (`frontend-web/src/validation.js`)

Validators return `{ valid, errors: { field: messageKey }, firstError }` and reuse
`validation.*` message keys. Verified rules (from the frontend test suite):

| Validator | Rules |
| --- | --- |
| `validateCrop` | name, season, cultivationStatus, area (positive, ≤ realistic max), sowingDate required; harvest must not precede sowing |
| `validateExpense` | cropId, categoryId, description, amount (positive) required |
| `validateSale` | cropId, quantity, unit, pricePerUnit (positive) required |
| `validateAlert` | cropName, mandi, condition, positive target required |
| `validateMandiPrice` | mandi, commodity, modalPrice required; max must not be below min |
| `validateProfile` | name required; email and mobile format checked |

## 11. Data types (persistence)

PostgreSQL schema (`khetbhav-backend/migrations/001_init.sql`):

- **Money** columns are `NUMERIC(14,2)` (e.g. `expenses.amount`, `sales.amount`,
  `sales.price_per_unit`).
- **Quantities** are `NUMERIC(14,3)` (e.g. `sales.quantity`).
- **Areas** are `NUMERIC(12,2)` (e.g. `crops.area_acres`, `farms.total_area_acres`).
- Identifiers are UUIDs; every user-owned table carries `user_id` for ownership.

## 12. Edge cases and conventions

| Case | Behaviour |
| --- | --- |
| Empty transaction list | `computeTotals` → all zeros |
| Zero revenue | `computeProfitMargin` → `0` |
| Negative net | Preserved; rendered with error styling (`profitVariant` on the client) |
| Non-numeric / blank input | `toSafeNumber` → `0` (never `NaN`) |
| Missing min/max mandi price | Derived as ±10% of the modal price |
| Unknown unit id | falls back to quintal / factor 1 (never `NaN`) |
| Sale without quantity/price | Rejected by validation (400) |
| Season with no crops | Season comparison row has zero values |
| Crop with financial history | DELETE → 409 until `?force=true` |

## 13. Estimated vs. actual

- **Actual** values come from recorded transactions: expenses, sales (income), net and
  margin (`computeTotals`, `computeNetProfit`, `computeProfitMargin`).
- **Estimated** values are mandi projections: `computeMandiNetReturn` (per-quintal net
  after transport) and `computeEstimatedNetEarnings` (full selling scenario).
- Estimated figures are never written into the transaction ledger, and the API keeps
  `actual` and estimated data in separate response fields.
