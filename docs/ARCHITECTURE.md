# Architecture

This document describes the architecture of the KhetBhav platform: the React web
client, the Node.js + Express backend it talks to over HTTP, and the PostgreSQL
(Supabase) database behind that API. Diagrams reflect the current code; anything not
yet wired is labelled as planned.

## 1. Complete system architecture

The platform is:

```text
React Web Application ──▶ Node.js + Express API ──▶ PostgreSQL (Supabase)
Flutter Mobile App ─────▶ (same API, planned)
```

Current reality: the React web client (`khetbhav-web/frontend-web`) is implemented and
talks to the Express backend (`khetbhav-backend`) over HTTP **by default**
(`VITE_DATA_PROVIDER=http`). The backend is implemented with a dual-driver repository
layer and runs against either an in-memory store (development/tests) or PostgreSQL via
Supabase. The Flutter mobile app is out of scope for this documentation.

```mermaid
graph LR
    subgraph Clients["Clients"]
        Web["React Web App<br/>(implemented)"]
        Mobile["Flutter Mobile App<br/>(planned / out of scope)"]
    end

    subgraph Backend["Backend (implemented)"]
        API["Node.js + Express 5 API"]
        Repo["Repository layer<br/>(memory | postgres)"]
        PG["PostgreSQL<br/>(Supabase)"]
    end

    subgraph External["External services"]
        Firebase["Firebase Admin SDK<br/>(auth verifier, production; no real<br/>credentials configured yet)"]
        MandiFeed["Government mandi feed<br/>(not integrated)"]
    end

    Web -- "HTTP + Authorization: Bearer" --> API
    Mobile -. "planned" .-> API
    API --> Repo
    Repo -- "postgres driver (pg)" --> PG
    API -. "verify ID token (firebase mode)" .-> Firebase
    API -. "planned ingestion" .-> MandiFeed
```

Solid arrows are implemented today; dashed arrows are planned / not wired.

## 2. React frontend architecture

Layers, from outermost to innermost:

1. **Presentation** — pages and components. They read data exclusively from context
   hooks and compute derived values with pure utility functions. They never import
   mock data or call `fetch` directly.
2. **State** — React Context providers (`Settings`, `Toast`, `Crops`, `Diary`,
   `Mandi`, `Alerts`). Each owns one collection, exposes a `status`, and delegates
   I/O to a service.
3. **Service** — one service per domain (`cropsService`, `diaryService`,
   `mandiService`, `alertsService`, `settingsService`). Each selects a provider
   implementation at module load based on `useMockProvider`.
4. **Provider** — the HTTP provider (`apiClient`) is the default for the running app;
   the mock provider (in-browser, persisted) is reserved for the unit-test suite.
5. **Infrastructure** — `apiClient` (fetch) is the default data path; `storageAdapter`
   (localStorage) is still used for browser-local concerns (the auth token and the
   local dev identity) and by the mock provider. Both are configured via
   `config/env.js`.

```mermaid
flowchart TD
    Page["Page component"] --> CtxHook["Context hook<br/>useCrops / useDiary / …"]
    Page --> Util["Pure utility<br/>finance / format / validation"]
    CtxHook --> Svc["Domain service"]
    Svc --> Choice{"useMockProvider?"}
    Choice -- "false (default)" --> Http["HTTP provider<br/>apiClient request()"]
    Choice -- "true (unit tests)" --> Mock["Mock provider<br/>createCollectionStore"]
    Http --> Api["apiClient<br/>fetch + timeout + ApiError<br/>+ Bearer token"]
    Api --> Express["Express API"]
    Express --> Repo["Repository<br/>memory | postgres"]
    Repo -. "postgres driver" .-> DB["PostgreSQL (Supabase)"]
    Mock --> Store["mock/store.js<br/>registry + persistence"]
    Store --> Storage["storageAdapter<br/>localStorage / memory"]
```

## 3. Frontend service layer

Every service exposes the same shape: a list of async methods plus a normaliser that
converts raw input into the stored record shape. The provider is selected at module
load:

```js
const provider = useMockProvider ? createMockProvider() : createHttpProvider();
```

| Service | Methods | Mock persistence key | HTTP endpoints (`http` provider) |
| --- | --- | --- | --- |
| `cropsService` | `list`, `get`, `create`, `update`, `remove` | `data:crops` | `GET/POST /crops`, `GET/PUT/DELETE /crops/:id` |
| `diaryService` | `list`, `get`, `create`, `update`, `remove` | `data:transactions` | `GET/POST /transactions`, `GET/PUT/DELETE /transactions/:id` |
| `mandiService` | `list`, `listHistory`, `create`, `update`, `remove` | `data:mandi`, `data:mandiHistory` | `GET/POST /mandi/rates`, `GET /mandi/history?commodity=`, `PUT/DELETE /mandi/rates/:id` |
| `alertsService` | `list`, `listHistory`, `create`, `update`, `remove` | `data:alerts`, `data:alertHistory` | `GET /alerts`, `GET /alerts/history`, `POST /alerts`, `PUT/DELETE /alerts/:id` |
| `settingsService` | `getProfile`, `updateProfile`, `resetDemoData` | `data:profile` | `GET/PUT /me/profile`, `POST /me/reset-demo` |

The mock provider uses `createCollectionStore(name, seedItems)` from
`src/services/mock/store.js`, which keeps a module-level registry keyed by name so
every service instance shares the same in-memory collection. Reads/writes are wrapped
in `simulate(compute, MOCK_LATENCY_MS)` to exercise loading states. It seeds from
`src/services/mock/mockData.js` and is only selected when `VITE_DATA_PROVIDER=mock`
(set by `vite.config.js` for the test run).

Normalisers (e.g. `normalizeCrop`, `normalizeTransaction`, `normalizeRate`,
`normalizeAlert`, `normalizeProfile`) accept the incoming value plus the existing
record (on update) and fill defaults, so partial updates do not drop fields.

## 4. Authentication flow

Authentication is now implemented end to end. On startup `bootstrapAuth()` (called
from `src/main.jsx` before the app renders) resolves a token and hands it to
`apiClient`; `apiClient` then attaches `Authorization: Bearer <token>` to every
request, and the Express `authenticate` middleware verifies it and resolves the user.

- `bootstrapAuth()` is a **no-op** when the mock provider is active or when
  `VITE_FIREBASE_ENABLED=true` (in the latter case a real Firebase ID token is used).
- Otherwise it requests a short-lived token from the backend development-only endpoint
  (`POST /auth/dev-token`) using a stable browser-local identity persisted in
  `localStorage`, and refreshes it when stale. This is the **local development**
  strategy only.
- The backend resolves identity per `config.auth.mode` (`dev` locally / `firebase` in
  production) and provisions the user record. See
  [AUTHENTICATION_AND_AUTHORIZATION.md](./AUTHENTICATION_AND_AUTHORIZATION.md).

```mermaid
sequenceDiagram
    participant U as User
    participant Main as main.jsx
    participant Auth as bootstrapAuth()
    participant Api as apiClient
    participant API as Express /auth/dev-token
    participant BE as Express (authenticate)

    Note over Main,Auth: Runs before first render
    Main->>Auth: bootstrapAuth()
    alt mock provider or VITE_FIREBASE_ENABLED=true
        Auth-->>Main: null (no-op / real token used instead)
    else HTTP provider, dev auth
        Auth->>Auth: resolve stored dev identity (localStorage)
        Auth->>API: POST /auth/dev-token { uid, email, name }
        API-->>Auth: { token, expiresInSeconds }
        Auth->>Api: setAuthToken(token)
    end
    Api->>BE: request + "Authorization: Bearer <token>"
    BE->>BE: verify token → provision user → req.user
    BE-->>Api: JSON payload (or 401/403)
```

Firebase Authentication with **real credentials is not configured** yet, so the
production `firebase` mode is implemented but has never been exercised against a live
Firebase project (see [FIREBASE_SUPABASE_INTEGRATION.md](./FIREBASE_SUPABASE_INTEGRATION.md)).

## 5. Data access flow

```mermaid
flowchart LR
    UI["UI event<br/>(form submit)"] --> Ctx["Context action<br/>addCrop()"]
    Ctx --> Svc["cropsService.create()"]
    Svc --> Norm["normalizeCrop()"]
    Norm --> Prov{"provider"}
    Prov -- "http (default)" --> Req["apiClient.post('/crops')"]
    Req --> Api["Express route → controller"]
    Api --> Srv["service → repository"]
    Srv --> Repo["memory | postgres"]
    Repo -. "postgres" .-> PG["PostgreSQL (Supabase)"]
    Srv --> Resp["JSON payload"]
    Resp --> Ctx2["Context updates state + toast"]
    Prov -- "mock (tests)" --> Col["collection.insert()"]
    Col --> Persist["storageAdapter.set()"]
    Persist --> Ctx2
    Ctx2 --> Render["React re-renders consumers"]
```

Reads follow the same path: a page (or `loadX`) calls the service's `list`, the result
becomes context state, and pages derive numbers with `src/utils/finance.js`.

## 6. Express backend integration

The integration is no longer just prepared — it is implemented, and it is the default
path for the running app:

1. **`src/config/env.js`** — `VITE_DATA_PROVIDER` defaults to `'http'` and
   `VITE_API_BASE_URL` points at the backend origin, so `useMockProvider` resolves to
   `false` and every service uses the HTTP provider. Setting
   `VITE_DATA_PROVIDER=mock` switches back to the in-browser provider (used by tests).
2. **Service normalisers** — they accept the field shapes the backend returns, so the
   response contract in [API_REQUIREMENTS.md](./API_REQUIREMENTS.md) maps 1:1 to
   current records.

```mermaid
sequenceDiagram
    participant Web as React Web App
    participant Client as apiClient
    participant API as Express API
    participant Repo as Repository (memory | postgres)
    participant DB as PostgreSQL (Supabase, postgres driver only)

    Web->>Client: request(method, path, body)
    Client->>API: fetch(BASE_URL + path, Authorization: Bearer)
    API->>Repo: service call (user-scoped)
    Repo->>DB: SQL (postgres driver)
    DB-->>Repo: rows
    Repo-->>API: records
    API-->>Client: JSON payload (bare array/object) or error envelope
    Client-->>Web: parsed data or ApiError
    Web->>Web: context state update → re-render
```

The switch is configuration-only; there is no code change required in pages,
components or contexts to move between the HTTP and mock providers.

## 7. Firebase and Supabase responsibilities

Firebase and Supabase each have a clear, implemented boundary — but neither is
provisioned with real credentials/infrastructure in this environment:

| Concern | Current reality | Owner |
| --- | --- | --- |
| Identity / authentication | Dev tokens locally; Firebase ID-token verification in production mode (implemented, not configured with real credentials) | Firebase (server-side Admin SDK) |
| Primary database | In-memory driver in dev/tests; PostgreSQL driver implemented for Supabase and SQL migrations written | PostgreSQL via Supabase (`pg`) |
| File / object storage | None | Undecided (Supabase Storage / Firebase Storage) |
| Real-time features | None | Not decided |
| Push notifications | Not delivered (`notificationsService.sendPush` returns `delivered: false`) | Firebase Cloud Messaging (planned) |

Important: the web client **never** talks to Supabase directly — it only calls the
Express API. The backend uses the Supabase PostgreSQL connection string through the
`pg` driver and, because the API connects with the `service_role`, that role bypasses
Row Level Security by design; ownership is therefore also enforced in the
service/repository layer. See
[FIREBASE_SUPABASE_INTEGRATION.md](./FIREBASE_SUPABASE_INTEGRATION.md).

## 8. Cross-cutting concerns

| Concern | Implementation |
| --- | --- |
| Theming | `SettingsContext.applyTheme` sets `document.documentElement.dataset.theme`; `system` resolves via `prefers-color-scheme` |
| Internationalisation | `src/locales/index.js` `createTranslator` + en/mr/hi dictionaries |
| Money formatting | `src/utils/format.js` (`en-IN`, ₹) and `SettingsContext.formatMoney` |
| Numeric safety | `src/utils/number.js` (`toSafeNumber`, `roundCurrency`, `multiplyCurrency`) |
| Notifications in UI | `ToastContext` (transient messages only) |
| Error surfacing | `apiClient` throws `ApiError`; contexts capture `error`; pages render `ErrorState` |
| Backend security | Helmet, CORS allow-list (`CORS_ORIGINS`), rate limiting, morgan logging |
| Backend validation | Zod schemas applied per route segment (`src/middleware/validate.js`) |
| Backend error handling | Centralised `errorHandler` normalises ApiError/Zod/JSON/PG errors to `{ error: { code, message, details? } }` and never leaks stack traces |
| Backend configuration | `src/config/environment.js` is the single source of `process.env` and fails fast on unsafe production config |

## 9. Known architectural limitations

- Firebase Authentication is implemented on the server but **not configured** with real
  credentials; the production `firebase` auth path has never been exercised against a
  live Firebase project.
- Supabase/PostgreSQL is **not provisioned** in this environment. The PostgreSQL driver
  is implemented and shares one descriptor source with the memory driver, but it has not
  been run against a live database here (tests use the memory driver).
- No live government mandi price feed is integrated; `ingestGovernmentPrice` requires an
  explicit `verified: true` flag and never fabricates live prices.
- Push notifications are not delivered — `notificationsService.sendPush` is a documented
  no-op until Firebase Cloud Messaging is wired.
- The Dashboard and Profit Analysis pages still compute their figures **client-side**
  from crops + transactions via `src/utils/finance.js`; they do not call
  `/api/dashboard/*` or `/api/analytics/*`. Those backend endpoints are implemented and
  tested and are intended for the mobile app / other consumers.
- The web app has no login/registration UI: it bootstraps a local dev identity (or a
  real Firebase token, once configured) rather than presenting a sign-in screen.
