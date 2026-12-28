# KhetBhav Backend API

Node.js + Express backend for the KhetBhav agricultural financial management
platform. It exposes a REST API used by the React web client (and, later, the
Flutter mobile app), persists data in PostgreSQL (Supabase), and verifies
Firebase Authentication ID tokens.

- **Runtime:** Node.js 20+ (developed on v24.x) **and** Cloudflare Workers
- **Framework:** Express 5
- **Language:** JavaScript (CommonJS)
- **Database:** PostgreSQL via Supabase (`pg`)
- **Auth:** Firebase ID tokens — Firebase Admin SDK on Node, `jose` (JWKS) on Workers / isolated local dev tokens
- **Validation:** Zod
- **Tests:** Jest + Supertest
- **Security:** Helmet, CORS allow-list, rate limiting, centralized error handling

---

## 1. Project structure

```text
khetbhav-backend/
├── migrations/
│   ├── 001_init.sql          # 11 tables, constraints, indexes
│   ├── 002_rls.sql           # Row Level Security policies
│   └── run.js                # Idempotent migration runner
├── src/
│   ├── config/
│   │   ├── environment.js    # Single source of process.env + fail-fast validation
│   │   ├── database.js       # pg Pool + type parsers + transactional helper
│   │   └── firebase.js       # Firebase Admin init + verifyIdToken
│   ├── constants/index.js    # Seasons, categories, units, enums, defaults
│   ├── controllers/          # Thin HTTP handlers (parse → service → respond)
│   ├── middleware/           # authenticate, validate, errorHandler, rateLimit, logger, notFound
│   ├── repositories/
│   │   ├── descriptors.js    # camelCase ⇄ snake_case column descriptors (one source of truth)
│   │   ├── memory/index.js   # In-memory driver (dev + tests)
│   │   └── postgres/index.js # PostgreSQL driver deriving SQL from descriptors
│   ├── routes/               # Express routers per module + alias routes
│   ├── services/             # All business logic (finance, crops, diary, mandi, alerts, dashboard, analytics, users)
│   ├── utils/                # ApiError, asyncHandler, http envelope, devToken, logger, numbers, pagination, ids
│   ├── validators/           # Zod request schemas
│   ├── app.js                # createApp() – middleware stack assembly
│   ├── server.js             # Node HTTP bootstrap + graceful shutdown
│   └── worker.mjs            # Cloudflare Workers entry (httpServerHandler bridge)
├── tests/                    # Jest + Supertest suites
├── .env.example
├── .dev.vars.example         # wrangler dev env template (copy to .dev.vars)
├── wrangler.jsonc            # Cloudflare Workers deployment configuration
├── package.json
└── README.md
```

The repository layer is driver-based: the **same descriptors** generate both the
in-memory behaviour and the PostgreSQL SQL, so the API behaves identically with
or without a real database.

---

## 2. Setup

```bash
cd khetbhav-backend
npm install
cp .env.example .env       # then edit values
npm run dev                # nodemon, http://localhost:5000
```

### Scripts

| Script | Description |
| --- | --- |
| `npm start` | Run the server (`node src/server.js`). |
| `npm run dev` | Run with nodemon auto-reload. |
| `npm test` | Jest + Supertest suite (`--runInBand`). |
| `npm run test:watch` | Jest in watch mode. |
| `npm run migrate` | Apply SQL migrations to `DATABASE_URL`. |
| `npm run worker:dev` | Run the Cloudflare Workers runtime locally (`wrangler dev`). |
| `npm run worker:check` | Worker compatibility check (`wrangler deploy --dry-run`). |
| `npm run deploy` | Deploy to Cloudflare Workers (`wrangler deploy`). |

---

## 3. Environment variables

See [.env.example](.env.example) for the full annotated list. Key variables:

| Variable | Purpose |
| --- | --- |
| `NODE_ENV` | `development` \| `test` \| `production`. |
| `PORT` | HTTP port (default `5000`). |
| `API_PREFIX` | Route prefix (default `/api`). |
| `CORS_ORIGINS` | Comma-separated allowed browser origins. |
| `DATABASE_DRIVER` | `memory` (dev/test) or `postgres`. Defaults to `postgres` when `DATABASE_URL` is set. |
| `DATABASE_URL` | Supabase/PostgreSQL connection string. |
| `AUTH_MODE` | `firebase` (production) or `dev` (local only). |
| `ALLOW_DEV_AUTH` | Must be `true` to enable the local dev-token endpoint. |
| `DEV_AUTH_SECRET` | Local-only HMAC secret for dev tokens. |
| `FIREBASE_PROJECT_ID` / `FIREBASE_CLIENT_EMAIL` / `FIREBASE_PRIVATE_KEY` | Firebase Admin service-account credentials (server-side only). |
| `ENABLE_DEMO_SEED` | Permit demonstration seeding (forced `false` in production). |

`src/config/environment.js` validates configuration and **fails fast** in
production if dev auth, the memory driver, or missing Firebase credentials are
detected. On Node this happens at startup (`src/server.js`); on Cloudflare
Workers it happens on the first request, so that Worker version uploads (which
evaluate the module's top-level code before secrets are bound) are not broken.

---

## 4. Authentication

- Production: the client sends `Authorization: Bearer <firebase_id_token>`.
  Express verifies it and rejects invalid/expired/disabled identities.
  - On **Node** the Firebase Admin SDK is used (with revocation checks).
  - On **Cloudflare Workers** the token is verified with `jose` against
    Firebase's published JWKS (the Admin SDK is not a first-class Workers
    dependency). See `src/config/firebase.js`; the runtime is selected
    automatically.
- The verified identity is resolved into `req.user`. **No route trusts a
  user id supplied in the body or query string.**
- Local development: when `NODE_ENV !== production` **and**
  `ALLOW_DEV_AUTH=true`, `POST /api/auth/dev-token` issues a short-lived
  HMAC-signed token. This endpoint is never mounted in production and the
  environment validator refuses to boot that way.

---

## 5. API overview

All business routes require a bearer token. Responses return the payload
directly; list endpoints expose pagination via headers; errors use a consistent
envelope: `{ "error": { "code", "message", "details"? } }`.

| Area | Endpoints |
| --- | --- |
| Health | `GET /api/health` |
| Auth (local only) | `POST /api/auth/dev-token` |
| Crops | `GET/POST /api/crops`, `GET /api/crops/summary`, `GET/PATCH/PUT/DELETE /api/crops/:cropId` |
| Crop Diary | `GET/POST /api/transactions`, `GET /api/transactions/summary`, `GET/PATCH/PUT/DELETE /api/transactions/:transactionId` |
| Mandi | `GET/POST /api/mandi-prices`, `GET /api/mandi-prices/compare`, `GET /api/mandi-prices/history`, `GET /api/mandi-prices/markets`, `GET/PATCH/PUT/DELETE /api/mandi-prices/:priceId`, `GET /api/mandis`, `GET /api/mandis/:mandiId` |
| Mandi (alias) | `GET/POST /api/mandi/rates`, `GET /api/mandi/history`, `GET/PATCH/PUT/DELETE /api/mandi/rates/:priceId` |
| Alerts | `GET/POST /api/alerts`, `GET /api/alerts/history`, `GET/PATCH/PUT/DELETE /api/alerts/:alertId` |
| Dashboard | `GET /api/dashboard/overview`, `/transactions`, `/crops`, `/financial-performance` |
| Analytics | `GET /api/analytics/overview`, `/crops`, `/expenses`, `/trends`, `/season-comparison`, `/reports` |
| User | `GET/PATCH/PUT /api/users/me`, `GET/PATCH/PUT /api/users/me/preferences`, `POST /api/users/me/reset-demo`, `GET/PATCH/PUT /api/me/profile`, `GET/PATCH/PUT /api/me/preferences`, `POST /api/me/reset-demo` |

---

## 6. Database

Eleven entities: `users`, `farms`, `crops`, `crop_seasons`, `expenses`, `sales`,
`mandi_markets`, `mandi_prices`, `price_alerts`, `notifications`,
`user_preferences`.

- UUID primary keys, `NUMERIC` for money, foreign keys + constraints, timestamps, indexes.
- Migrations live in `migrations/`; apply with `npm run migrate`.
- Row Level Security in `002_rls.sql` scopes rows to `app.current_user_id`
  (the `service_role` used by the API legitimately bypasses RLS, so ownership is
  additionally enforced in the services/repositories).

---

## 7. Tests

```bash
npm test
```

Runs against the in-memory driver with dev auth — no database or Firebase
credentials required. Suites cover authentication, cross-user isolation, crop /
expense / sale CRUD, dashboard and profit calculations, mandi filtering and
comparison, alert CRUD, and user settings.

---

## 8. Security notes

- Firebase Admin credentials, Supabase service-role keys and the database URL
  are **server-side only** and are never returned to the browser.
- Helmet, CORS allow-listing and rate limiting are applied globally.
- Error responses never leak stack traces or raw database errors.
- Demonstration data is clearly labelled (`isDemonstration`, `source`) and can
  only be seeded outside production.

---

## 9. Cloudflare Workers deployment

The same Express application (`createApp`) is deployed to Cloudflare Workers.
`src/worker.mjs` bridges Node's `http` server model to the Workers `fetch`
handler via the official Express integration — `httpServerHandler` from
`cloudflare:node` — so **no long-running `app.listen()` process is used as the
deployment entry point**. `app.listen()` is only called to register the server
inside the Worker; the bridge intercepts it. Local Node development continues to
use `src/server.js`.

### How it works

- `wrangler.jsonc` → `main: "src/worker.mjs"`, `compatibility_flags: ["nodejs_compat"]`,
  `compatibility_date: "2025-09-01"` (auto-enables the Node HTTP server modules).
- Worker variables/secrets are bridged into `process.env` before the app loads,
  so `src/config/environment.js` behaves identically on both runtimes.
- `express-rate-limit` is initialised lazily on the first request (Workers
  forbid async I/O and random generation in the global scope).
- Environment validation also runs lazily, on the first request, not at module
  scope. Cloudflare evaluates a Worker's top-level code when uploading a version
  (before secrets are bound), so a global-scope throw would fail the deployment.
  The fail-fast guarantee is preserved at runtime.

### Local Worker run

```bash
cp .dev.vars.example .dev.vars   # then edit
npm run worker:dev               # wrangler dev, http://localhost:8787
```

### Secrets (never committed)

Non-secret configuration lives in `wrangler.jsonc` → `vars`. Secrets are stored
with Wrangler and injected at runtime:

```bash
npx wrangler secret put DATABASE_URL          # Supabase Postgres connection string
npx wrangler secret put FIREBASE_PROJECT_ID
npx wrangler secret put FIREBASE_CLIENT_EMAIL
npx wrangler secret put FIREBASE_PRIVATE_KEY  # full PEM, newlines as \n
```

### Verify then deploy

```bash
npm test                 # unit + integration suite
npm run worker:check     # wrangler deploy --dry-run (Worker compatibility)
npm run deploy           # npx wrangler deploy
```

The deployed Worker URL is the frontend's `VITE_API_BASE_URL`. Add that origin
to `CORS_ORIGINS` in `wrangler.jsonc` before deploying.
