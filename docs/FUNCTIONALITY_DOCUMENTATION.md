# Functionality Documentation

This document describes every implemented screen and feature of the KhetBhav web
application, screen by screen. It documents what the code does today, including
where each value comes from and how it is calculated. Mock, demonstration and
not-implemented behaviour is labelled explicitly.

## Contents

- [A. Dashboard](#a-dashboard)
- [B. My Crops](#b-my-crops)
- [C. Crop Diary](#c-crop-diary)
- [D. Mandi Prices](#d-mandi-prices)
- [E. Profit Analysis](#e-profit-analysis)
- [F. Price Alerts](#f-price-alerts)
- [G. Settings](#g-settings)
- [H. Global layout and navigation](#h-global-layout-and-navigation)
- [I. Not found](#i-not-found)

---

## A. Dashboard

Route `/` → `DashboardPage`. The dashboard is a read-only overview that aggregates
data from the Crops, Diary, Mandi and Settings contexts. All figures recompute
automatically whenever the underlying context data changes, because they are derived
during render (no stored/denormalised totals).

### A.1 Layout of the screen

| Region | Component | Content |
| --- | --- | --- |
| Welcome banner | `WelcomeSection` | Greeting with user's short name, season selector, "Add Entry" button |
| Summary cards | 4 × `StatCard` | Total Expenses, Total Earnings, Net Profit, Active Crops |
| Financial chart | `FinancialChart` | 6-month income / expense / profit trend |
| Mandi snapshot | `MandiSnapshot` | Up to 4 mandi price rows with net return |
| Crop overview | up to 3 × `CropCard` | Active crops with per-crop net position |
| Recent transactions | `TransactionsTable` (limit 6, view-all link) | Latest diary entries |

### A.2 Financial summary cards

The four cards are built from values computed in `DashboardPage` and labelled with
translation keys (`dashboard.*`):

| Card | Value source | Notes |
| --- | --- | --- |
| Total Expenses | `computeTotals(dashboardTransactions).expenses` | Sum of `amount` for `type === 'expense'` |
| Total Earnings | `computeTotals(dashboardTransactions).income` | Sum of `amount` for `type === 'income'` |
| Net Profit | `computeTotals(...).net` | `income − expenses`; value colour follows sign |
| Active Crops | Count of crops in scope + `computeTotalArea(crops)` | Subtext shows crop count and total acres |

`dashboardTransactions` is the diary transaction list. When the season filter is set,
only transactions belonging to crops of that season are included (see A.7).

### A.3 Total expenses, total earnings, net profit/loss

Computed by `computeTotals()` in `src/utils/finance.js`:

```text
expenses = roundCurrency( Σ amount where type == "expense" )
income   = roundCurrency( Σ amount where type == "income"  )
net      = roundCurrency( income − expenses )
```

`net` is a signed value: negative means a loss and is rendered with the error colour
via `profitVariant(net)`.

### A.4 Financial performance chart

`FinancialChart` renders a recharts `ComposedChart` from `computeMonthlySeries()`:

- a filled Area for monthly `income` (green),
- a dashed Line for monthly `expenses` (red),
- a Line for monthly `profit` (dark green).

`computeMonthlySeries(transactions, 6)`:

1. Finds the latest transaction date (falls back to today if none parse).
2. Builds the six month buckets ending at that month via `listRecentMonths`.
3. Sums income/expense/profit per bucket with `computeTotals`.

When there are no transactions, `FinancialChart` renders an `EmptyState` instead of
the chart. `formatMonthLabel` renders each month label.

### A.5 Recent transactions

`TransactionsTable` receives the transaction list, `limit={6}` and
`showViewAll`. It is **read-only on the dashboard** (no edit/delete handlers passed),
and its "view all" link points to `ROUTES.diary` (`/diary`). Each row shows date,
description, crop, category (resolved through `categoryLabel`), and amount, with
income/expense styling.

### A.6 Crop overview and mandi snapshot

- The crop overview shows the first three crops (each as a `CropCard`) with a
  per-crop net figure from `computeCropProfitability`. `profitVariant` decides the
  badge colour.
- `MandiSnapshot` shows up to four mandi rows, each with its modal price and a net
  return from `computeMandiNetReturn({ modalPrice, transportCostPerQtl })`.

### A.7 Season filtering

`WelcomeSection` provides a season selector. The selected season is held in
`DashboardPage` local state and applied as follows:

- Crops are filtered to `crop.season === selectedSeason` (when a season is chosen).
- Summary cards, the chart and the recent-transactions table use only transactions
  whose `cropId` belongs to the filtered crop set.

The "Add Entry" button opens `AddEntryModal` (a thin wrapper over
`TransactionFormModal`) so a transaction can be recorded without leaving the
dashboard.

### A.8 What happens when data changes

Because every figure is derived during render from context state, adding/editing a
crop or transaction immediately re-renders the dashboard with the new totals, chart,
crop cards and mandi snapshot. There is no cache to invalidate.

---

## B. My Crops

Route `/crops` → `MyCropsPage`. Full create / read / update / delete for crops,
plus search, season filter, cultivation-status filter and a detail view.

### B.1 Crop listing

Crops are shown as `CropGridCard` tiles. Each tile shows the crop image (or a
fallback), name, variety, season, area, cultivation-status badge, and the per-crop
net position and margin from `computeCropProfitability`. `computeTotalArea` supplies
the total cultivated area shown in the header.

### B.2 Add crop

"Add Crop" opens `CropFormModal` (conditionally mounted). On submit the page calls
`addCrop` from `CropsContext`, which calls `cropsService.create`, prepends the record
to context state, and shows a success toast. On failure an error toast is shown.

### B.3 Edit crop

Each crop card exposes an edit action that opens `CropFormModal` in edit mode,
pre-filled by `toFormState(crop)`. Submitting calls `updateCrop`, which calls
`cropsService.update(id, patch)` and replaces the record in context state.

### B.4 Delete crop

Delete opens `ConfirmDialog`. Confirming calls `deleteCrop`, which calls
`cropsService.remove(id)` and removes the record from context state with a toast.
Transactions that referenced the crop remain in the diary (there is no cascade
delete in the frontend store).

### B.5 Crop details

`CropDetailsModal` shows the full record plus financials from
`computeCropFinancials(crop, transactions)` — expenses, income, net and margin —
rendered as `DetailRow`s.

### B.6 Search, season and status filtering

`MyCropsPage` holds three filters:

| Filter | Field | Behaviour |
| --- | --- | --- |
| Search | `search` | Case-insensitive match on crop name/variety/location |
| Season | `season` | Matches `crop.season` (`kharif` / `rabi` / `zaid`) |
| Status | `statusFilter` | Matches `crop.cultivationStatus` |

### B.7 Season management

Seasons are a fixed enumeration in `src/constants/app.js`:

| id | labelKey |
| --- | --- |
| `kharif` | `season.kharif` |
| `rabi` | `season.rabi` |
| `zaid` | `season.zaid` |

A crop belongs to exactly one season (its `season` field). Seasons are not
user-creatable in the current app.

### B.8 Crop status management

Cultivation status is a fixed enumeration with a badge variant:

| id | labelKey | Badge variant | Meaning |
| --- | --- | --- | --- |
| `planned` | `cropStatus.planned` | neutral | Planned, not yet sown |
| `sown` | `cropStatus.sown` | warning | Sown |
| `growing` | `cropStatus.growing` | warning | Growing |
| `harvested` | `cropStatus.harvested` | success | Harvested |

Active crops (used on the dashboard and in season totals) are those whose status is
not `harvested`.

```mermaid
stateDiagram-v2
    [*] --> planned
    planned --> sown
    sown --> growing
    growing --> harvested
```

The crop form lets any status be set directly — these transitions describe the typical
cultivation progression, not an enforced state machine.

### B.9 Crop fields

Stored shape produced by `normalizeCrop` (see also
[DATABASE_REQUIREMENTS.md](./DATABASE_REQUIREMENTS.md)):

| Field | Type | Required | Description | Validation |
| --- | --- | --- | --- | --- |
| `id` | string | system | Unique id (`crop-…`) | generated |
| `name` | string | yes | Crop name | `validation.cropNameRequired` |
| `variety` | string | no | Variety / cultivar | — |
| `season` | string | yes | `kharif`/`rabi`/`zaid` | `validation.seasonRequired` |
| `areaAcres` | number | yes | Cultivated area in acres | positive; `validation.areaRequired`; `≤ 1000` else `validation.areaTooLarge` |
| `sowingDate` | string (ISO date) | yes | Sowing date | `validation.sowingDateRequired`; valid date else `validation.dateInvalid` |
| `expectedHarvestDate` | string (ISO date) | no | Expected harvest | valid date; not before sowing (`validation.harvestBeforeSowing`) |
| `cultivationStatus` | string | yes | Status enum | `validation.statusRequired` |
| `location` | string | no | Plot / field label | — |
| `farmName` | string | no | Farm name | — |
| `imageUrl` | string | no | Crop image URL | — |
| `createdAt` | string (ISO) | system | Creation timestamp | — |
| `updatedAt` | string (ISO) | system | Last update timestamp | — |

---

## C. Crop Diary

Route `/diary` → `CropDiaryPage`. A single ledger of **expense** and **sale (income)**
transactions with filtering, financial summary and full CRUD.

### C.1 Adding an expense

"Add Expense" opens `TransactionFormModal` with `initialType='expense'`. Fields:
crop, category (one of `EXPENSE_CATEGORIES`), description, amount, date. Submitting
calls `addTransaction`, which normalises the record and shows the `toast.expenseAdded`
message.

### C.2 Adding a sale

"Add Sale" opens `TransactionFormModal` with `initialType='income'`. Fields: crop,
quantity, unit, price per unit, date, mandi, buyer. The modal computes and previews
`saleTotal = multiplyCurrency(quantity, pricePerUnit)` live. Submitting shows the
`toast.saleAdded` message. The stored `amount` is always the derived total.

### C.3 Editing a transaction

Edit opens `TransactionFormModal` pre-filled via `toFormState(transaction, type)`.
On submit `updateTransaction` re-runs `normalizeTransaction`, so a sale's `amount` is
recomputed when quantity or price changes.

### C.4 Deleting a transaction

Delete opens `ConfirmDialog`; confirming calls `deleteTransaction`.

### C.5 Transaction history

`TransactionsTable` renders the ledger with edit/delete actions (handlers passed, so
`showActions` is true). Category labels are resolved through `categoryLabel(tx, t)`,
which uses `SALE_CATEGORY` for income rows and `EXPENSE_CATEGORIES` for expense rows.

### C.6 Filtering

`useFilteredTransactions` applies the filter object held in the page
(`EMPTY_FILTERS = { cropId, categoryId, search, from, to }`):

| Filter | Fields | Notes |
| --- | --- | --- |
| Crop filter | `cropId` | Matches `transaction.cropId` |
| Category filter | `categoryId` | Options are `[SALE_CATEGORY, ...EXPENSE_CATEGORIES]` |
| Search | `search` | Matches description (and related text) |
| Date range | `from`, `to` | Inclusive range on `transaction.date` |

### C.7 Financial summary

The page shows totals from `computeTotals(filteredTransactions)`: expenses, income
and net for the current filter selection.

### C.8 Transaction fields

Expense categories (`EXPENSE_CATEGORIES`) and the sale category:

| id | labelKey | icon |
| --- | --- | --- |
| `seeds` | `expenseCategory.seeds` | grass |
| `fertilizers` | `expenseCategory.fertilizers` | compost |
| `pesticides` | `expenseCategory.pesticides` | bug_report |
| `labour` | `expenseCategory.labour` | groups |
| `irrigation` | `expenseCategory.irrigation` | water_drop |
| `machinery` | `expenseCategory.machinery` | agriculture |
| `transportation` | `expenseCategory.transportation` | local_shipping |
| `other` | `expenseCategory.other` | receipt_long |
| `crop-sale` | `expenseCategory.cropSale` | payments (sales only) |

Stored transaction shape (`normalizeTransaction`):

| Field | Type | Expense | Sale | Description |
| --- | --- | --- | --- | --- |
| `id` | string | yes | yes | Unique id (`tx-…`) |
| `type` | string | always `expense` | always `income` | Record kind |
| `cropId` | string | required | required | Owning crop |
| `categoryId` | string | required (defaults `other`) | forced `crop-sale` | Category |
| `description` | string | required | required | Free text |
| `amount` | number | as entered | **derived** `quantity × pricePerUnit` | Ledger amount |
| `date` | string (ISO date) | required | required | Transaction date |
| `quantity` | number | removed | required | Sale quantity |
| `unit` | string | removed | default `qtl` | `qtl`/`kg`/`ton` |
| `pricePerUnit` | number | removed | required | Price per unit |
| `mandi` | string | removed | optional | Selling mandi |
| `buyer` | string | removed | defaults to `mandi` | Buyer |
| `createdAt` / `updatedAt` | string (ISO) | system | system | Timestamps |

Sales always carry the sale fields; expenses have those fields deleted by the
normaliser so they can never hold stale sale data.

---

## D. Mandi Prices

Route `/mandi` → `MandiPricesPage`. Shows mandi (APMC) rates, price comparison,
estimated net return, historical modal prices, and allows manual price entry.

### D.1 Data provenance (important)

The mandi data in the app is **not a live external feed**. Each rate record carries
`isDemonstration` and `source`:

| Source | `isDemonstration` | How it appears |
| --- | --- | --- |
| Seed/demo records (`MANDI_SEED`) | `true` | Shown with a "Demo Data" badge; not editable/deletable |
| Records the user adds | `false` | `source: 'Manual entry'`; editable and deletable |

A banner on the page states that the displayed prices are demonstration data. The
price-history dataset (`MANDI_HISTORY_SEED`) is likewise demonstration data for five
commodities over six months.

This must be preserved on any future integration: only rows with
`isDemonstration === false` are user-owned and mutable in the UI.

### D.2 Filters

| Filter | Field | Behaviour |
| --- | --- | --- |
| Commodity | `commodity` | Pill buttons over `COMMODITIES`; matches `rate.commodity` |
| District | `district` | Matches `rate.district` |
| State | `state` | Matches `rate.state` (currently only `Maharashtra`) |
| Search | `search` | Matches mandi / commodity / variety |

### D.3 Price comparison and summary

Four `StatCard`s summarise the filtered set (e.g. best modal price, best net return).
Each row shows mandi, commodity/variety, distance, min/max/modal price and the net
return per quintal from `computeMandiNetReturn(rate)` (= `modalPrice −
transportCostPerQtl`).

### D.4 Historical prices

`MandiPriceChart` renders a recharts `LineChart` of the selected commodity's monthly
modal prices from `listHistory(commodity)`, with a demo badge. History is
demonstration data.

### D.5 Manual price entry

"Add Price" opens `MandiPriceFormModal`. `toFormState(rate)` seeds the form
(transport cost defaults to `'50'`). Submitting calls `addRate`, which creates a
record with `isDemonstration: false` and `source: 'Manual entry'`. Only manual rows
(`isManual = !row.isDemonstration`) show edit/delete actions in the table.

### D.6 Mandi rate fields

`normalizeRate` produces:

| Field | Type | Required | Description | Default / validation |
| --- | --- | --- | --- | --- |
| `id` | string | system | Unique id (`m-…`) | generated |
| `mandi` | string | yes | Mandi name | `validation.mandiRequired` |
| `commodity` | string | yes | Commodity | default `Onion`; `validation.commodityRequired` |
| `variety` | string | no | Variety | default `Local` |
| `district` | string | no | District | default `Nashik` |
| `state` | string | no | State | default `Maharashtra` |
| `distanceKm` | number | no | Distance to mandi | default `15` |
| `minPrice` | number | no | Minimum price ₹/qtl | default `round(modal × 0.9)`; if provided must be positive; `validation.priceInvalid` |
| `maxPrice` | number | no | Maximum price ₹/qtl | default `round(modal × 1.1)`; must be ≥ min else `validation.maxLessThanMin` |
| `modalPrice` | number | yes | Modal price ₹/qtl | positive; `validation.modalPriceRequired` |
| `transportCostPerQtl` | number | no | Transport ₹/qtl | default `50` |
| `updatedDate` | string (ISO date) | no | Price date | defaults to today |
| `isDemonstration` | boolean | system | Demo flag | `true` for seeds, `false` for manual |
| `source` | string | system | Provenance label | `Demonstration data` / `Manual entry` |

### D.7 Transportation cost and estimated net earnings

Two related calculations exist:

- **Per-quintal net return** (used in the table/snapshot, from
  `computeMandiNetReturn`):

  ```text
  netReturnPerQtl = roundCurrency(modalPrice − transportCostPerQtl)
  ```

- **Estimated net earnings** for selling a quantity (`computeEstimatedNetEarnings`),
  available as a utility for a full selling scenario:

  ```text
  gross     = roundCurrency(quantity × pricePerUnit)
  transport = roundCurrency(quantity × transportCostPerUnit)
  net       = roundCurrency(gross − transport − otherCosts)
  ```

---

## E. Profit Analysis

Route `/analytics` → `ProfitAnalysisPage`. Financial analysis across crops and
seasons, with an expense breakdown and CSV report export.

### E.1 KPIs

The page renders `StatCard`s for total investment (expenses), total revenue (income),
net profit/loss and profit margin, computed across all transactions:

```text
investment = computeTotals(transactions).expenses
revenue    = computeTotals(transactions).income
net        = computeTotals(transactions).net
margin     = computeProfitMargin(revenue, net)      // (net / revenue) × 100, 0 when revenue = 0
```

### E.2 Crop-wise profitability

A panel lists each crop with its financials from `computeCropProfitability(crops,
transactions)` — expenses, income, net and margin per crop.

### E.3 Expense breakdown

`computeExpenseBreakdown(transactions, EXPENSE_CATEGORIES)` returns per-category
totals with percentages of total expenses:

```text
categoryAmount  = roundCurrency( Σ amount where type == "expense" and categoryId == id )
categoryPercent = total > 0 ? roundCurrency((categoryAmount / total) × 100) : 0
```

Rows with `amount <= 0` are dropped and the remainder is sorted descending by amount.
The UI renders each as a labelled bar; the `icon` from the category descriptor is
used.

### E.4 Season comparison

`computeSeasonComparison(crops, transactions, SEASONS)` produces, per season
(`kharif`/`rabi`/`zaid`):

| Output | Meaning |
| --- | --- |
| `cropCount` | Crops in the season |
| `investment` | Season expenses |
| `revenue` | Season income |
| `profit` | Season net |
| `margin` | `computeProfitMargin(revenue, profit)` |

Seasons with no crops/transactions still appear (with zero values).

### E.5 Charts

The page uses the same financial visual language as the dashboard (`FinancialChart`
and breakdown bars). All values are derived at render time.

### E.6 Report generation

A "Download report" action builds a CSV using `buildCsv(sections)` and
`downloadTextFile(filename, content)` from `src/utils/report.js`:

- `csvRow(...)` escapes fields; `buildCsv` joins sections.
- `downloadTextFile` creates a Blob and triggers a browser download, with a
  `\uFEFF` (UTF-8 BOM) prefix so Excel reads non-ASCII text correctly.
- The filename is suffixed with `todayIso()`.

### E.7 Empty state

If there is no data (`hasData` false), the page renders an `EmptyState` prompting the
user to add crops/transactions, instead of empty charts.

---

## F. Price Alerts

Route `/alerts` → `PriceAlertsPage`. Configure price thresholds, enable/disable them,
and view an alert history.

> **Scope note.** Alerts are **configuration records only**. The app does not send
> push, email or SMS notifications. `alertsService` explicitly documents that no
> notification delivery is wired. The "notification preferences" on this page and in
> Settings are stored flags; they do not trigger delivery. Do not represent alerts as
> delivering notifications.

### F.1 Alert fields

`normalizeAlert` produces:

| Field | Type | Required | Description | Validation |
| --- | --- | --- | --- | --- |
| `id` | string | system | Unique id (`al-…`) | generated |
| `cropName` | string | yes | Commodity to watch | `validation.commodityRequired` |
| `mandi` | string | yes | Mandi to watch | `validation.mandiRequired` |
| `condition` | string | yes | `above` or `below` | default `above`; `validation.conditionRequired` |
| `targetPrice` | number | yes | Threshold ₹/qtl | positive; `validation.targetPriceRequired` |
| `currentPrice` | number | no | Last known price | default 0 |
| `enabled` | boolean | system | Active flag | default `true` |
| `createdAt` / `updatedAt` | string (ISO) | system | Timestamps | — |

### F.2 Create, edit, delete

- "Add Alert" opens `AlertFormModal` (conditionally mounted) via `AlertFormModal`
  props `{ isOpen, onClose, mode, alert }`.
- Edit opens the same modal in edit mode, pre-filled from the alert.
- Delete uses `ConfirmDialog` then `deleteAlert`.

### F.3 Enable / disable

Each alert card has a toggle calling `toggleAlert`, which flips `enabled`. The
sidebar's Price Alerts item shows a badge with the count of enabled alerts
(`alerts.filter(a => a.enabled).length`).

### F.4 Above-target and below-target conditions

`ALERT_CONDITIONS` defines `above` (`alerts.conditionAbove`) and `below`
(`alerts.conditionBelow`). The **condition is stored and displayed only**; the app
does not poll prices to evaluate whether the condition is met.

### F.5 Derived status

`resolveStatus(alert)` in `PriceAlertsPage` derives a display status
(`paused` / `triggered` / `watching`) from `enabled` and price comparison, and
`STATUS_BADGE` maps it to a `Badge` variant. This is a display derivation, not a
notification.

```mermaid
stateDiagram-v2
    [*] --> watching
    watching --> paused: enabled = false
    paused --> watching: enabled = true
    watching --> triggered: price crosses target
    triggered --> watching: price retreats
```

The status is computed at render time; it is not stored or persisted.

### F.6 Alert history

`listHistory()` returns `ALERT_HISTORY_SEED` records (cropName, mandi, condition,
targetPrice, triggeredPrice, triggeredAt), shown in a history panel. The history is
seed/demonstration data; the app does not append to it at runtime.

### F.7 Notification preferences

The page exposes preference checkboxes (e.g. in-app, push, weekly summary) that are
persisted through the profile. They control stored flags only — no delivery channel
is connected.

### F.8 Alert history fields

| Field | Type | Description |
| --- | --- | --- |
| `id` | string | Unique id (`ah-…`) |
| `cropName` | string | Commodity |
| `mandi` | string | Mandi |
| `condition` | string | `above` / `below` |
| `targetPrice` | number | Configured threshold |
| `triggeredPrice` | number | Price at trigger |
| `triggeredAt` | string (ISO datetime) | Trigger time |

---

## G. Settings

Route `/settings` → `SettingsPage`. Manages the farmer profile and app preferences.
A render-time re-seed pattern keeps the form in sync with the loaded profile:

```js
if (profile !== syncedProfile) {
  setSyncedProfile(profile);
  setForm(toFormState(profile));
}
```

`toFormState(profile)` maps the profile into form fields.

### G.1 Sections

| Section | Contents | Persistence |
| --- | --- | --- |
| Personal Profile | Name (required), short name, mobile, email, avatar URL | `updateProfile` |
| Farm Info | State, district, village, primary farm, total land (acres) | `updateProfile` |
| Preferences | Language, theme, currency, measurement unit | `setLanguage` / `setPreference` / `updateProfile` |
| Notifications | In-app, push, price alerts, weekly summary toggles | `setNotificationPreference` |
| Account Management | Sign out / delete account — **disabled placeholders** | none (not implemented) |
| Reset Demo Data | Restore all seed data | `resetDemoData` (calls `resetAllStores`) |

### G.2 Profile management

Profile fields (see [DATABASE_REQUIREMENTS.md](./DATABASE_REQUIREMENTS.md) for the
full table): `id`, `name`, `shortName`, `mobile`, `email`, `state`, `district`,
`village`, `primaryFarm`, `totalLandAcres`, `language`, `theme`, `currency`, `unit`,
`avatarUrl`, `notifications`. Validation is via `validateProfile`: `name` required;
`email` must match `/^[^\s@]+@[^\s@]+\.[^\s@]+$/`; `mobile` must match
`/^[+0-9\s-]{7,}$/`; `totalLandAcres` must be positive when provided.

### G.3 Farm information

State/district/village/primary farm are free text (state/district also have enumer-
ations in `constants/app.js`: `DISTRICTS`, `STATES`). `totalLandAcres` is numeric.

### G.4 Language

Languages: `en` (English), `mr` (मराठी), `hi` (हिन्दी) from `LANGUAGES`. Changing it
calls `setLanguage`, which switches the active dictionary at runtime.

### G.5 Theme

Themes from `THEMES`: `light`, `dark`, `system`. `SettingsContext.applyTheme` sets the
active theme; `system` resolves the OS preference via `prefers-color-scheme`.

### G.6 Currency

Only `INR` (`CURRENCIES`, symbol ₹) is defined; `formatMoney` formats with `en-IN`.

### G.7 Measurement units

Units from `UNITS`: `qtl` (quintal, `toKg: 100`), `kg` (`toKg: 1`), `ton`
(`toKg: 1000`). The profile's `unit` is the user's default display unit and is the
normalisation basis for prices (`normalizePricePerQuintal`) and quantities
(`convertQuantity`).

### G.8 Notification settings

Boolean preferences `inApp`, `push`, `priceAlerts`, `weeklySummary`. Stored on the
server-side profile; the backend creates notification records when a price alert
fires, but no push/email delivery channel is configured yet.

### G.9 Account management

Sign-out and delete-account controls are present but **disabled** and labelled as
not yet available. Authentication now exists (Firebase in production; a local
development token during local development) and all module data is persisted
server-side through the Express API, but the client-side sign-out / account-deletion
UI has not been enabled yet.

---

## H. Global layout and navigation

- `AppLayout` is the shell: fixed `Sidebar` + `Header` + the routed page via
  `<Outlet context={{ searchQuery }} />`. It keeps `sidebarOpen` state and derives the
  page title by looking up the current pathname in the sidebar navigation items.
- `Sidebar` (at `components/Sidebar.jsx`) renders the seven module `NavLink`s from the
  navigation items in `constants/app.js`, the brand SVG, an alerts badge (enabled
  alert count) and a bottom profile card.
- `Header` shows a breadcrumb, a search input (which feeds `searchQuery` to the active
  page), a language selector, a notification button and a profile button.
- `ToastContext` renders transient success/error messages triggered by mutations.

```mermaid
flowchart LR
    Layout["AppLayout"] --> Sidebar["Sidebar (nav + alerts badge + profile)"]
    Layout --> Header["Header (breadcrumb, search, language, notifications)"]
    Layout --> Outlet["Outlet → active page<br/>context: { searchQuery }"]
```

## I. Not found

Route `*` → `NotFoundPage`, which renders a message and a link back to `/`.

---

## Implementation status summary

| Feature | Status |
| --- | --- |
| Dashboard aggregation | Implemented (derived from context) |
| Crop CRUD, search, filter, status | Implemented |
| Transaction (expense/sale) CRUD, filter, totals | Implemented |
| Mandi comparison, manual entry, history chart | Implemented (demo + manual data) |
| Profit analysis, expense breakdown, season comparison | Implemented |
| CSV report export | Implemented (client-side download) |
| Price alert CRUD, enable/disable, history | Implemented (configuration only) |
| Settings: profile, farm, language, theme, currency, units, notifications | Implemented |
| Sign-out / delete account | Not implemented (disabled) |
| Notification delivery | Not implemented |
| Real mandi price feed | Not implemented |
