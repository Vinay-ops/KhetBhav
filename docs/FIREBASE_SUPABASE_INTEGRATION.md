# Firebase and Supabase Integration

## 1. Summary

Firebase and Supabase now have concrete, implemented roles on the **backend** — but
neither is provisioned with real credentials/infrastructure in this environment, and the
**web client** integrates with neither directly.

- **Firebase** is the production identity provider: the backend verifies Firebase ID
  tokens with the **Firebase Admin SDK** (`firebase-admin`, see `src/config/firebase.js`).
  No real Firebase project credentials are configured yet, so this path is unexercised.
- **Supabase** is the intended host for the **PostgreSQL** database. The backend talks to
  it through the `pg` driver (`src/config/database.js`) with the Supabase service-role
  connection string; SQL migrations (including Row Level Security) are written. Supabase
  is **not provisioned** in this environment, so the driver has not run against a live
  database here.
- The React app never talks to Firebase (SDK not installed) or Supabase directly; it only
  calls the Express API. Its `VITE_FIREBASE_ENABLED` / `VITE_SUPABASE_ENABLED` flags are
  still inert.

## 2. Current Firebase integration

| Aspect | Status |
| --- | --- |
| Server SDK (`firebase-admin`) installed | **Yes** (backend dependency) |
| Server SDK initialised | Only when credentials are present; **not** in this environment |
| ID-token verification | Implemented (`src/config/firebase.js` → `verifyIdToken(token, true)`), used by `src/middleware/authenticate.js` in `firebase` mode |
| Client SDK installed (web) | **No** |
| Feature using Firebase | Production authentication (verification only); push notifications **not** wired |
| Frontend flag | `FIREBASE_ENABLED` (from `VITE_FIREBASE_ENABLED === 'true'`) — default `false`, consulted by `bootstrapAuth()` |

`src/config/environment.js` reads the Admin credentials and marks Firebase
`configured` only when all three are present:

```js
firebase.configured = Boolean(firebase.projectId && firebase.clientEmail && firebase.privateKey);
```

In production, `validate()` refuses to boot if `AUTH_MODE=firebase` and
`firebase.configured` is `false`. When credentials are absent, `verifyIdToken` throws
`firebase/not-configured` and the middleware returns `401` rather than trusting callers.

**No real Firebase project is configured**, so the production auth path has never been
exercised. The web app has no Firebase sign-in code.

## 3. Current Supabase integration

| Aspect | Status |
| --- | --- |
| Supabase client SDK installed | **No** |
| Provided via REST/SDK from the client | **No** — the web app never talks to Supabase |
| Backend database driver | PostgreSQL via `pg` (`src/config/database.js`), targeting a Supabase connection string |
| Migrations | `migrations/001_init.sql` (11 tables) and `migrations/002_rls.sql` (Row Level Security), applied by `migrations/run.js` |
| Feature using Supabase | Primary data persistence (via the Express repository layer) |
| Frontend flag | `SUPABASE_ENABLED` (from `VITE_SUPABASE_ENABLED === 'true'`) — default `false`, inert |

The backend connects with the Supabase `service_role`, which **bypasses RLS by design**,
so ownership is additionally enforced in the service/repository layer. RLS in
`002_rls.sql` scopes rows to the session setting `app.current_user_id`
(`SELECT set_config('app.current_user_id', '<uuid>', true)`) and fails closed when the
setting is absent.

## 4. Current data and identity providers (what actually runs today)

| Concern | Current provider |
| --- | --- |
| Persistence | Repository layer: **in-memory driver** (default dev/tests) or **PostgreSQL driver** (when `DATABASE_DRIVER=postgres`/`DATABASE_URL` set) |
| Identity | Backend-verified bearer token: local dev tokens (dev mode) or Firebase ID tokens (firebase mode) |
| Demonstration data | `src/services/demoSeed.js` seeds labelled sample data (5 crops, 17 transactions, 6 mandi rates, 3 alerts) via `POST /me/reset-demo` — outside production only |
| File storage | None |
| Push notifications | None delivered (`notificationsService.sendPush` returns `{ delivered: false, reason: 'push-provider-not-configured' }`) |

## 5. Planned responsibilities

The boundaries are now largely decided; what remains is provisioning the real services
and wiring the client.

| Concern | Provider | Status |
| --- | --- | --- |
| Authentication | Firebase Auth (production), verified server-side by the Admin SDK | Implemented; **needs real credentials** |
| Local/dev authentication | Backend HMAC dev tokens (isolated, non-production) | Implemented |
| Primary database | PostgreSQL via Supabase (`pg`) | Driver + migrations implemented; **needs provisioning** |
| File / object storage (crop images, avatars) | Supabase Storage / Firebase Storage | **Open** |
| Real-time updates | Not decided | **Open** |
| Push notifications | Firebase Cloud Messaging | **Planned / not wired** |

## 6. Authentication provider

- Backend verification is implemented — see
  [AUTHENTICATION_AND_AUTHORIZATION.md](./AUTHENTICATION_AND_AUTHORIZATION.md).
- `apiClient` provides `setAuthTokenProvider` / `setAuthToken`; `bootstrapAuth()`
  currently issues a **dev token** locally. Wiring `setAuthTokenProvider` to Firebase's
  `getIdToken` (once the client SDK is added) is the remaining client-side step.
- Production requires a real Firebase project + service-account credentials in the
  backend environment.

## 7. Database provider

- The running app uses the in-memory driver in dev/tests and the PostgreSQL driver when a
  database is configured. The web client always goes through the Express API — it never
  connects to the database.
- The database is PostgreSQL (Supabase). Eleven entities are defined in
  `migrations/001_init.sql`: `users`, `farms`, `crops`, `crop_seasons`, `expenses`,
  `sales`, `mandi_markets`, `mandi_prices`, `price_alerts`, `notifications`,
  `user_preferences`. See [DATABASE_REQUIREMENTS.md](./DATABASE_REQUIREMENTS.md).
- Supabase is **not provisioned** here; the PostgreSQL driver is implemented and shares
  one descriptor source with the memory driver but has not been run against a live
  database in this environment.

## 8. Storage provider / file upload requirements

There is currently **no file upload** anywhere in the app. Image values
(`crop.imageUrl`, `profile.avatarUrl`) are plain URL strings; the forms accept a URL
string, not a file.

If upload is added, the following would be required:

- An upload endpoint or signed-URL flow (Express, Supabase Storage, or Firebase
  Storage).
- Accepted MIME types and size limits.
- Where to store the resulting URL and how to reference it (fields already exist:
  `crop.imageUrl`, `profile.avatarUrl`).

This is **pending**; no upload code exists.

## 9. Security considerations

- Firebase Admin credentials and the Supabase service-role key are **server-side only**
  and never shipped to the browser.
- The web app only reads `VITE_`-prefixed variables (public by design); no secrets belong
  there.
- `src/config/environment.js` fails fast in production if dev auth is enabled, the memory
  driver is used, or Firebase is selected without credentials.
- Demonstration data is clearly labelled (`isDemonstration`, `source`) and can only be
  seeded outside production.
- Row Level Security is enabled as defence in depth; application-level ownership checks
  remain the primary enforcement because the API connects as `service_role`.

## 10. Environment variables (names only)

Frontend (`khetbhav-web/frontend-web/.env`, template: `.env.example`) — **this file now
exists**:

| Variable | Read by | Purpose | Required now |
| --- | --- | --- | --- |
| `VITE_API_BASE_URL` | `src/config/env.js` | Express API origin | Yes (`http://localhost:5000/api`) |
| `VITE_API_TIMEOUT_MS` | `src/config/env.js` | Request timeout (default 15000) | No |
| `VITE_DATA_PROVIDER` | `src/config/env.js` | `http` (default) or `mock` | No |
| `VITE_STORAGE_NAMESPACE` | `src/config/env.js` | localStorage prefix (default `khetbhav`) | No |
| `VITE_MOCK_LATENCY_MS` | `src/config/env.js` | Simulated latency (default 180) | No |
| `VITE_FIREBASE_ENABLED` | `src/config/env.js` | Switches `bootstrapAuth()` off the dev path | No (`false` today) |
| `VITE_SUPABASE_ENABLED` | `src/config/env.js` | Inert flag | No |

Frontend variables that *would* be required once the Firebase client SDK is added (names
indicative, not yet referenced by code):

| Variable | Purpose |
| --- | --- |
| `VITE_FIREBASE_API_KEY` | Firebase web config (public) |
| `VITE_FIREBASE_AUTH_DOMAIN` | Firebase web config |
| `VITE_FIREBASE_PROJECT_ID` | Firebase web config |
| `VITE_FIREBASE_APP_ID` | Firebase web config |

Backend (`khetbhav-backend/.env`, template: `.env.example`):

| Variable | Purpose |
| --- | --- |
| `NODE_ENV`, `PORT`, `API_PREFIX` | Runtime / routing |
| `CORS_ORIGINS` | Browser origin allow-list |
| `LOG_LEVEL`, `RATE_LIMIT_*` | Logging / rate limiting |
| `DATABASE_DRIVER`, `DATABASE_URL`, `DATABASE_SSL` | PostgreSQL (Supabase) connection |
| `AUTH_MODE`, `ALLOW_DEV_AUTH`, `DEV_AUTH_SECRET` | Authentication mode |
| `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` | Firebase Admin service account (**server-side only**) |
| `ENABLE_DEMO_SEED` | Permit demonstration seeding (forced `false` in production) |

`AUTH_TOKEN_STORAGE_KEY` is **not** an env variable — it is a constant
(`'khetbhav:auth:token'`) in `src/config/env.js`.

## 11. Pending integration work

| Item | Status |
| --- | --- |
| Provision a real Firebase project + service account | Pending |
| Add the Firebase client SDK and a sign-in flow in the web app | Pending |
| Wire `setAuthTokenProvider` to Firebase `getIdToken` | Pending |
| Provision Supabase PostgreSQL and run `npm run migrate` | Pending |
| Add Supabase/Firebase Storage + file-upload flow | Pending |
| Wire Firebase Cloud Messaging for push | Pending |
| Integrate a verified government mandi price feed | Pending |

## 12. Notes

- The backend Firebase and Supabase boundaries are implemented; the remaining work is
  **provisioning real services and wiring the client**, not writing new integration code.
- The web app never talks to Firebase or Supabase directly — it only calls the Express
  API.
- Do not describe push notifications or file upload as working: neither is wired.
