# Backend Implementation — Status and Path to Production

> **Status update.** The Node.js + Express backend **is implemented**
> (`khetbhav-backend/`). It has an Express app, routes, controllers, services, an
> in-memory and a PostgreSQL repository layer, Zod validation, dev + Firebase auth
> modes, PostgreSQL migrations and a Jest + Supertest test suite. The React web client
> talks to it over HTTP by default (`VITE_DATA_PROVIDER=http`).
>
> This document previously described the backend as future work. It is now a practical
> guide to the **remaining** work required to make the implemented backend
> production-ready. Nothing in the "Remaining work" sections below currently works.

## 1. What is already implemented

```text
React Web App ─┐
               ├── Node.js + Express API ── PostgreSQL (Supabase)  [drivers implemented]
Flutter App ───┘        (mobile not yet wired)
```

Each module follows the same three layers:

```mermaid
flowchart LR
    Route["routes/"] --> Controller["controllers/"]
    Controller --> Validate["validators/ (Zod)"]
    Controller --> Service["services/"]
    Service --> Repo["repositories/ (memory | postgres)"]
    Repo --> DB["PostgreSQL / in-memory"]
    Service --> Fin["services/financeService"]
```

| Layer | Location | Notes |
| --- | --- | --- |
| App + middleware | `src/app.js` | `helmet`, CORS allow-list, JSON (1 MB), request logger, rate limiting, not-found + central error handler |
| Routing | `src/routes/` | `/api` prefix; every business route behind `authenticate` |
| Controllers | `src/controllers/` | Thin: parse → service → response |
| Validation | `src/validators/` | Zod schemas; server is authoritative |
| Services | `src/services/` | crops, transactions, mandi, alerts, notifications, users, dashboard, analytics, finance, demoSeed |
| Repositories | `src/repositories/` | **memory** (dev/test) and **postgres** (Supabase) drivers behind one descriptor-driven interface |
| Schema | `migrations/001_init.sql`, `002_rls.sql` | 11 core entities; money `NUMERIC(14,2)`, quantities `NUMERIC(14,3)` |
| Auth | `src/middleware/authenticate.js` | `dev` and `firebase` modes; `provisionUser` resolves the local user |
| Errors | `src/utils/ApiError.js`, `src/middleware/errorHandler.js` | single envelope, safe messages |

Configuration is centralised and validated at startup (`src/config/environment.js`):
it **fails fast** in production if dev auth is enabled, if the in-memory driver is used,
or if `firebase` mode is selected without credentials.

The implemented financial rules, service surfaces, validation and deletion policies are
documented in [BUSINESS_LOGIC.md](./BUSINESS_LOGIC.md). The API contract is in
[API_REQUIREMENTS.md](./API_REQUIREMENTS.md) and the schema in
[DATABASE_REQUIREMENTS.md](./DATABASE_REQUIREMENTS.md).

## 2. Remaining work for production readiness

### 2.1 Real Firebase Authentication + FCM push delivery

- **Firebase Authentication is not actually configured** (no real credentials). Provide
  `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL` and `FIREBASE_PRIVATE_KEY`, then set
  `AUTH_MODE=firebase`. The verification branch in `authenticate.js` exists but has not
  been exercised against a real Firebase project (tests use dev tokens).
- **Push delivery is not implemented.** `notificationsService.sendPush` returns
  `{ delivered: false, reason: 'push-provider-not-configured' }`. In-app notifications are
  persisted, but nothing delivers a push. To finish:
  1. Register device tokens per user (schema + endpoint — not present yet).
  2. Wire Firebase Cloud Messaging and call it from `sendPush`.
  3. Return a truthful `delivered` value instead of the current stub.
- The frontend `bootstrapAuth` (see [AUTHENTICATION_AND_AUTHORIZATION.md](./AUTHENTICATION_AND_AUTHORIZATION.md))
  currently obtains a **dev token** from `POST /api/auth/dev-token`; that endpoint is
  disabled in production. Once Firebase is live, the client must supply the real ID token.
  See [FIREBASE_SUPABASE_INTEGRATION.md](./FIREBASE_SUPABASE_INTEGRATION.md).

### 2.2 Provision Supabase/PostgreSQL and exercise the Postgres driver

- **Supabase/PostgreSQL is not provisioned here.** The `postgres` repository driver is
  fully implemented (`src/repositories/postgres/index.js`) but every automated test and
  the dev/demo runtime use the **in-memory** driver. The Postgres driver has **not** been
  integration-tested against a live database.
- To finish:
  1. Provision a Supabase (or self-hosted) Postgres instance and set `DATABASE_URL`.
  2. Run the migrations: `npm run migrate` (or execute `migrations/001_init.sql` then
     `002_rls.sql`).
  3. Set `DATABASE_DRIVER=postgres` (and `DATABASE_SSL` as required) and verify every
     module against the live database, including row-level security from `002_rls.sql`.
  4. Add integration tests that run against the live driver (today they only cover the
     in-memory driver).
- Startup already refuses `memory` in production and requires `DATABASE_URL` for
  `postgres`.

### 2.3 Live government / mandi price ingestion

- **No live price feed is connected.** Mandi prices come from demonstration rows
  (`isDemonstration: true`, `source: "Demonstration data"`) and user-entered rows
  (`source: "Manual entry"`). The API never fabricates a live price.
- The ingestion boundary exists: `mandiService.ingestGovernmentPrice(rows, { verified, source })`
  refuses to run unless the caller passes `verified: true` from a trusted process.
- To finish: schedule a job that fetches a verified government/mandi source and calls
  `ingestGovernmentPrice` with real values and a real timestamp, keeping demonstration
  rows clearly labelled; define the data source, retry/idempotency behaviour and how live
  rows coexist with demonstration rows.

### 2.4 Wire the Flutter mobile app

- The **Flutter mobile app is out of scope and untouched** by this work. The API is
  designed to be shared (service-level responses, camelCase fields, bearer auth), but the
  mobile client has not been pointed at it or verified.

### 2.5 (Optional) Have the React Dashboard / Analytics pages call the dedicated endpoints

- The backend already exposes dedicated aggregations (`GET /api/dashboard/*` and
  `GET /api/analytics/*`).
- **However, the React Dashboard and Profit Analysis pages still compute their figures
  client-side** from crops + transactions (which now come from the real API); they do not
  call `/api/dashboard` or `/api/analytics`. This is accurate today.
- To finish (optional, not required for correctness): switch those pages to the dedicated
  endpoints so server-authoritative figures are used consistently. Until then, the
  client-side `finance.js` and the server-side `financeService.js` must both stay in sync
  (see [BUSINESS_LOGIC.md](./BUSINESS_LOGIC.md)).

## 3. Frontend ↔ backend integration facts (current)

- The default provider is **HTTP** (`VITE_DATA_PROVIDER=http`); the mock provider is
  reserved for unit tests (`vite.config.js` sets `test.env.VITE_DATA_PROVIDER='mock'`).
- `src/services/api/apiClient.js` is the single HTTP client: base URL from
  `VITE_API_BASE_URL` (never hardcoded), request timeout, `ApiError` normalisation and
  bearer-token injection.
- `src/services/auth/authService.js` + `src/main.jsx` bootstrap a token at startup via the
  backend dev-token endpoint using a persisted, browser-local identity. This is a **no-op**
  when the mock provider is active or when real Firebase is enabled.

## 4. Error response standards (implemented)

Single envelope (`src/middleware/errorHandler.js`):

```json
{
  "error": {
    "code": "BAD_REQUEST",
    "message": "Request validation failed.",
    "details": { "name": "Crop name is required." }
  }
}
```

| Status | Code | Use |
| --- | --- | --- |
| 200 / 201 | — | Success (201 on create) |
| 400 | `BAD_REQUEST` | Validation failure |
| 401 | `UNAUTHORIZED` | Missing/invalid token |
| 403 | `FORBIDDEN` | Authenticated but not allowed (e.g. disabled account, editing another user's price) |
| 404 | `NOT_FOUND` | Resource not found (also used for cross-user access) |
| 409 | `CONFLICT` | Crop with financial history needs `?force=true` |
| 422 | `UNPROCESSABLE_ENTITY` | Semantically invalid |
| 500 | `INTERNAL_ERROR` | Unexpected error (generic message; details logged server-side) |

Known PostgreSQL error codes are mapped to safe responses (`23505` → 409, `23503` → 400,
`22P02` → 400). Stack traces and database internals are never sent to clients.

## 5. Security posture (implemented — verify in production)

- Tokens are verified on every protected route; **no request trusts a client-supplied
  user id**. `req.user` is the provisioned row resolved from the verified token.
- Per-user scoping is enforced in every service/repository query.
- Input is validated with Zod; the Postgres driver builds parameterised statements from
  shared descriptors.
- `helmet`, a CORS allow-list (`CORS_ORIGINS`), request-size limits and rate limiting are
  configured; secrets are read only from environment variables.
- Production startup validation blocks the unsafe combinations (dev auth, in-memory DB,
  incomplete Firebase config).

## 6. Testing before release

The current automated coverage and the honest limitations (no browser automation, Postgres
driver not integration-tested, Firebase branch untested) are documented in
[TESTING_DOCUMENTATION.md](./TESTING_DOCUMENTATION.md). Before a production release:

1. Add live-database (Postgres) integration tests.
2. Add Firebase-auth verification tests.
3. Exercise the FCM push path end-to-end once configured.
4. Add browser E2E coverage for the web client.
