# Web Application Overview

## 1. Product overview

KhetBhav is a financial management platform for Indian farmers. It centralises the
money side of farming — crop planning, expense tracking, crop sales, mandi (market)
price comparison, profitability analysis and price alerts — in a single dashboard.

The repository under `khetbhav-web/frontend-web` is the **web client**. It is a
client-side React single-page application that renders in the browser and talks to
the **KhetBhav Express API** (`khetbhav-backend`) over HTTP by default
(`VITE_DATA_PROVIDER=http`). In production the client authenticates with Firebase
and sends the resulting ID token as a bearer token; for local development it can
bootstrap a short-lived development token from the backend. An in-browser mock
provider is retained only for the unit-test suite.

## 2. Purpose of KhetBhav

- Help a farmer see, in one place, whether each crop is making or losing money.
- Record every expense (seeds, fertiliser, labour, transport, etc.) against a crop.
- Record crop sales and derive the sale amount automatically.
- Compare mandi (APMC market) modal/min/max prices and estimate the net return after
  transport.
- Summarise profitability per crop and per season, and export a report.
- Configure price alerts so the farmer is notified when a target price is reached.

## 3. Target users

| User | Description |
| --- | --- |
| Farmer / farm owner | Primary user. Manages crops, expenses, sales and views profitability. |
| Farm manager / family member | Assists with data entry and monitoring. |
| (Future) Agronomist / advisor | Would review profitability and mandi data. Not a distinct role in the current app. |

The app is designed for low-to-moderate digital literacy: large tap targets, clear
labels, three languages (English, Marathi, Hindi), and currency formatting in Indian
Rupees (`en-IN`).

## 4. Technology stack

| Layer | Technology | Version (from `package.json`) |
| --- | --- | --- |
| UI framework | React | 19.3.1 |
| DOM runtime | react-dom | 19.3.1 |
| Build tool / dev server | Vite | 8.4.5 |
| Language | JavaScript (JSX) | — |
| Routing | react-router-dom | 7.18.8 |
| Charts | recharts | 3.11.3 |
| Styling | Tailwind CSS via `@tailwindcss/vite` | 4.3.5 |
| Test runner | vitest (jsdom environment) | 5.1.2 |
| Test DOM | jsdom | 29.1.1 |
| Linter | oxlint | 1.98.0 |
| Node type definitions | @types/node | 24.10.1 |

Scripts (`package.json`):

| Script | Command | Purpose |
| --- | --- | --- |
| `dev` | `vite` | Start the development server |
| `build` | `vite build` | Production build |
| `preview` | `vite preview` | Preview the production build |
| `lint` | `oxlint` | Static analysis |
| `test` | `vitest run` | Run the unit test suite once |
| `test:watch` | `vitest` | Run tests in watch mode |

Note: there is no `type-check` script and no TypeScript dependency; the project is
plain JavaScript.

## 5. Application modules

The sidebar exposes seven modules, each backed by a route and a page component:

| Module | Route | Page component | Summary |
| --- | --- | --- | --- |
| Dashboard | `/` | `DashboardPage` | Financial summary, chart, recent transactions, crop overview, mandi snapshot |
| My Crops | `/crops` | `MyCropsPage` | Crop CRUD, search/filter, crop detail |
| Crop Diary | `/diary` | `CropDiaryPage` | Expense and sale transactions, history, filtering |
| Mandi Prices | `/mandi` | `MandiPricesPage` | Commodity/mandi price comparison, manual price entry |
| Profit Analysis | `/analytics` | `ProfitAnalysisPage` | Profitability by crop/season, expense breakdown, CSV export |
| Price Alerts | `/alerts` | `PriceAlertsPage` | Alert configuration, enable/disable, history |
| Settings | `/settings` | `SettingsPage` | Profile, farm info, preferences, notifications, account |

A `NotFoundPage` handles unknown routes.

## 6. Frontend architecture

The application follows a layered design in which **UI components never touch raw
data sources**. Data access is funnelled through React Context providers, which call
a **service layer**, which in turn uses either the HTTP provider (default, talks to
the Express API) or a mock provider (unit tests only). Storage is isolated behind a
storage adapter and an API client.

```mermaid
graph TD
    subgraph UI["UI Layer (React components)"]
        Pages["Pages<br/>DashboardPage, MyCropsPage, CropDiaryPage,<br/>MandiPricesPage, ProfitAnalysisPage,<br/>PriceAlertsPage, SettingsPage"]
        Layout["Layout<br/>AppLayout, Sidebar, Header"]
        Domain["Domain components<br/>crops/, diary/, mandi/, alerts/, dashboard widgets"]
        Common["Common components<br/>Modal, Button, ConfirmDialog,<br/>FormFields, StateViews, Badge, PageHeader, StatCard"]
    end

    subgraph State["State Layer (React Context)"]
        SettingsCtx["SettingsContext"]
        ToastCtx["ToastContext"]
        CropsCtx["CropsContext"]
        DiaryCtx["DiaryContext"]
        MandiCtx["MandiContext"]
        AlertsCtx["AlertsContext"]
    end

    subgraph Logic["Logic utilities"]
        Finance["utils/finance.js"]
        NumberU["utils/number.js"]
        Validation["utils/validation.js"]
        Format["utils/format.js"]
        Report["utils/report.js"]
    end

    subgraph Services["Service Layer"]
        CropsSvc["cropsService"]
        DiarySvc["diaryService"]
        MandiSvc["mandiService"]
        AlertsSvc["alertsService"]
        SettingsSvc["settingsService"]
    end

    subgraph Providers["Data providers"]
        MockP["Mock provider<br/>(createCollectionStore + seed)"]
        HttpP["HTTP provider<br/>(apiClient)"]
        Store["mock/store.js"]
        Seed["mock/mockData.js"]
    end

    subgraph Infra["Infrastructure"]
        Storage["storageAdapter<br/>(localStorage + memory fallback)"]
        ApiClient["apiClient<br/>(fetch + timeout + ApiError)"]
        Env["config/env.js"]
    end

    Pages --> State
    Layout --> State
    Pages --> Domain
    Pages --> Common
    Domain --> Common
    State --> Services
    Pages --> Logic
    Domain --> Logic
    Services --> MockP
    Services --> HttpP
    MockP --> Store
    MockP --> Seed
    MockP --> Storage
    HttpP --> ApiClient
    Services --> Env
    ApiClient --> Env
```

## 7. Project directory structure

```text
frontend-web/
├── index.html                 # HTML shell; loads Google Fonts + /src/main.jsx
├── package.json
├── vite.config.js             # Vite + Tailwind plugin + vitest config
├── .oxlintrc.json             # oxlint rules
└── src/
    ├── main.jsx               # React root; mounts <App/>
    ├── App.jsx                # Provider nesting + BrowserRouter + AppRoutes
    ├── index.css              # Tailwind import + theme tokens
    ├── config/
    │   └── env.js             # Environment-driven configuration
    ├── constants/
    │   └── app.js             # SEASONS, UNITS, EXPENSE_CATEGORIES, SALE_CATEGORY,
    │                          # CULTIVATION_STATUSES, LANGUAGES, THEMES, CURRENCIES,
    │                          # MEASUREMENT_UNITS, ROUTES-adjacent enums, DEFAULT_UNIT
    ├── routes/
    │   ├── AppRoutes.jsx      # Route table
    │   └── paths.js           # ROUTES path constants
    ├── locales/
    │   ├── index.js           # createTranslator + dictionaries registry
    │   ├── en.js / mr.js / hi.js
    ├── context/
    │   ├── SettingsContext.jsx
    │   ├── ToastContext.jsx
    │   ├── CropsContext.jsx
    │   ├── DiaryContext.jsx
    │   ├── MandiContext.jsx
    │   └── AlertsContext.jsx
    ├── hooks/
    │   ├── useDisclosure.js
    │   └── useFilteredTransactions.js
    ├── services/
    │   ├── api/
    │   │   ├── apiClient.js
    │   │   └── ApiError.js
    │   ├── storage/
    │   │   └── storageAdapter.js
    │   ├── mock/
    │   │   ├── store.js       # createCollectionStore, simulate, createId
    │   │   └── mockData.js    # seed data
    │   ├── crops/cropsService.js
    │   ├── diary/diaryService.js
    │   ├── mandi/mandiService.js
    │   ├── alerts/alertsService.js
    │   └── settings/settingsService.js
    ├── utils/
    │   ├── finance.js         # all money calculations
    │   ├── number.js
    │   ├── validation.js
    │   ├── format.js
    │   └── report.js          # CSV build + download
    ├── components/
    │   ├── layout/AppLayout.jsx
    │   ├── Sidebar.jsx
    │   ├── Header.jsx
    │   ├── StatCard.jsx
    │   ├── FinancialChart.jsx
    │   ├── TransactionsTable.jsx
    │   ├── CropCard.jsx
    │   ├── MandiSnapshot.jsx
    │   ├── WelcomeSection.jsx
    │   ├── AddEntryModal.jsx
    │   ├── common/            # Modal, Button, ConfirmDialog, Badge, PageHeader,
    │   │                      # FormFields, StateViews
    │   ├── crops/             # CropFormModal, CropDetailsModal, CropGridCard
    │   ├── diary/             # TransactionFormModal
    │   ├── mandi/             # MandiPriceChart, MandiPriceFormModal
    │   └── alerts/            # AlertFormModal
    ├── pages/
    │   ├── DashboardPage.jsx
    │   ├── MyCropsPage.jsx
    │   ├── CropDiaryPage.jsx
    │   ├── MandiPricesPage.jsx
    │   ├── ProfitAnalysisPage.jsx
    │   ├── PriceAlertsPage.jsx
    │   ├── SettingsPage.jsx
    │   └── NotFoundPage.jsx
    └── data/
        └── dashboardData.js   # legacy static demo data (not used by current pages)
```

## 8. Routing structure

Routes are declared in `src/routes/AppRoutes.jsx` and reference path constants from
`src/routes/paths.js` (`ROUTES`). The seven module routes are nested under a single
`AppLayout` shell (sidebar + header + `<Outlet/>`).

```mermaid
graph TD
    Router["BrowserRouter (App.jsx)"] --> Routes["AppRoutes"]
    Routes --> Layout["AppLayout (shell)"]
    Layout --> Dashboard["/ → DashboardPage"]
    Layout --> Crops["/crops → MyCropsPage"]
    Layout --> Diary["/diary → CropDiaryPage"]
    Layout --> Mandi["/mandi → MandiPricesPage"]
    Layout --> Profit["/analytics → ProfitAnalysisPage"]
    Layout --> Alerts["/alerts → PriceAlertsPage"]
    Layout --> Settings["/settings → SettingsPage"]
    Routes --> NotFound["* → NotFoundPage"]
```

`AppLayout` reads the current pathname, looks the matching entry up in the sidebar
navigation items to render the page title, keeps sidebar open/closed state, and
exposes a `searchQuery` value to child pages through `useOutletContext()`.

## 9. State management approach

State is managed with **React Context** (no Redux, MobX or react-query). Providers
are nested in `src/App.jsx` in this order:

```text
SettingsProvider
└── ToastProvider
    └── CropsProvider
        └── DiaryProvider
            └── MandiProvider
                └── AlertsProvider
                    └── BrowserRouter
                        └── AppRoutes
```

| Context | State held | Exposed operations |
| --- | --- | --- |
| `SettingsContext` | `profile`, `status`, `error`; language & preferences | `updateProfile`, `setLanguage`, `setPreference`, `setNotificationPreference`, `resetDemoData`, `formatMoney`; hook `useTranslation()` |
| `ToastContext` | list of transient toasts | `toast.success/error/info`, dismiss |
| `CropsContext` | `crops`, `status` (`loading`/`ready`/`error`), `error` | `loadCrops`, `addCrop`, `updateCrop`, `deleteCrop` |
| `DiaryContext` | `transactions`, `status`, `error` | `loadTransactions`, `addTransaction`, `updateTransaction`, `deleteTransaction` |
| `MandiContext` | `rates`, `history`, `status`, `error` | `loadMandi` (list + history via `Promise.all`), `addRate`, `updateRate`, `deleteRate` |
| `AlertsContext` | `alerts`, `history`, `status`, `error` | `loadAlerts`, `addAlert`, `updateAlert`, `deleteAlert`, `toggleAlert` |

Loading is modelled per collection: a provider exposes `status` of `loading`,
`ready` or `error`, and pages render the corresponding `LoadingState`, `ErrorState`
or content. Mutations are optimistic or refetch-based depending on the provider and
surface a toast on success/failure.

## 10. Reusable component architecture

Components are grouped by responsibility:

- **`components/common/`** — generic, domain-free building blocks:
  - `Modal` (Escape-to-close, backdrop click, body scroll lock, `SIZE_CLASSES` sm/md/lg/xl)
  - `Button` (`VARIANTS` primary/secondary/danger/ghost, `SIZES` sm/md)
  - `ConfirmDialog` (`role="alertdialog"`, `tone`, `busy`)
  - `Badge` (`VARIANTS` success/warning/error/neutral)
  - `PageHeader`
  - `FormFields` (`TextField`, `TextAreaField`, `SelectField`, `FieldWrapper`, `fieldClass(error)`)
  - `StateViews` (`LoadingState`, `ErrorState`, `EmptyState`)
- **Dashboard widgets** — `StatCard`, `FinancialChart`, `TransactionsTable`,
  `CropCard`, `MandiSnapshot`, `WelcomeSection`, `AddEntryModal`.
- **Domain folders** — `crops/`, `diary/`, `mandi/`, `alerts/` hold the
  create/edit modals and cards specific to each module.
- **Layout** — `components/layout/AppLayout.jsx` plus `Sidebar.jsx`, `Header.jsx`.

Convention: a page composes contexts (for data), utilities (for calculation) and
these components (for presentation). Modals are **conditionally mounted** when their
form state exists, which avoids stale form values.

## 11. Internationalisation and formatting

- `src/locales/index.js` exports `createTranslator(language)`, which looks up
  dot-path keys (e.g. `dashboard.totalExpenses`), supports `{placeholder}`
  interpolation, and falls back to English when a key is missing in the active
  dictionary.
- Dictionaries: `en.js` (primary, complete), `mr.js` (Marathi), `hi.js` (Hindi).
- `src/utils/format.js` centralises number/date/currency formatting with
  `DEFAULT_LOCALE = 'en-IN'` and the Indian Rupee symbol (₹).

## 12. Current implementation status

| Capability | Status | Notes |
| --- | --- | --- |
| All 7 modules render and are interactive | Implemented | Full CRUD for crops, transactions, manual mandi rates and alerts |
| Dashboard aggregation | Implemented | Derived from live context data via `utils/finance.js` |
| Profit analysis + CSV export | Implemented | Expense breakdown, crop-wise and season comparison, CSV download |
| Multilingual UI | Implemented | en / mr / hi |
| Data persistence | Implemented | Server-side via the Express API + PostgreSQL/Supabase; browser `localStorage` retained for the auth token and the test mock provider |
| Seed/demo data | Implemented (dev only) | Backend demonstration seed (`isDemonstration` flag + `source` label); reseeded via `POST /me/reset-demo`, blocked in production |
| HTTP provider | Implemented (default) | `apiClient` talks to the Express API; `VITE_DATA_PROVIDER` defaults to `http`; `mock` is selected only by the test config |
| Firebase auth | Implemented, not configured | Server-side Admin SDK token verification is wired; the web client SDK is not installed and no Firebase project/credentials are configured |
| Supabase | Implemented, not provisioned | Backend talks to PostgreSQL via `DATABASE_URL`; no Supabase SDK; not provisioned in this environment |
| Real mandi price feed | Not implemented | Prices are demonstration + manual entry only |
| Alert notifications | Partially implemented | Alerts trigger server-side records; push delivery returns `delivered:false` until FCM is configured |
| Backend API | Implemented | `khetbhav-backend` (Node.js + Express 5); 8 Jest suites / 68 tests pass |
| Role-based access control | Not implemented | Per-user ownership enforcement only (no roles/route guards) |

## 13. Known limitations

- Firebase Authentication is not configured (no real credentials): the production
  sign-in flow is implemented but has not been exercised against a live Firebase
  project. Locally the app bootstraps a development token instead.
- The Supabase/PostgreSQL instance is not provisioned in this environment; the
  PostgreSQL driver is implemented but has not been run against a live database.
- Mandi prices are not fetched from a live source; only demonstration data and manual
  entries exist.
- Price alerts do not deliver push notifications yet; they create server-side records
  but `sendPush` returns `delivered:false` until Firebase Cloud Messaging is wired.
- The Dashboard and Profit Analysis pages derive their figures on the client from
  crops + transactions; they do not call `/api/dashboard` or `/api/analytics`
  (those endpoints exist for the mobile app / other consumers).
- Environment variables are documented in the frontend `.env.example`
  (`VITE_API_BASE_URL`, `VITE_DATA_PROVIDER`, …) and the backend `.env.example`
  (see [FIREBASE_SUPABASE_INTEGRATION.md](./FIREBASE_SUPABASE_INTEGRATION.md)).
