# Authentication and Authorization

## 1. Summary

Authentication is **implemented end to end**. The Express backend is the single source
of request identity: it verifies a bearer token on every business route, resolves the
user, and never trusts a user id supplied in the request body or query string. The React
app obtains a token on startup through `bootstrapAuth()` and the shared `apiClient`
attaches it to every request.

Two auth modes exist, selected by `AUTH_MODE` in `src/config/environment.js`:

- **`dev`** — local-only HMAC-SHA256 tokens issued by `POST /api/auth/dev-token`. This
  is the mode used for local development and the automated test suite. It cannot be
  enabled in production.
- **`firebase`** — Firebase ID tokens verified with the Firebase Admin SDK
  (revocation check enabled). This is the production path. It is **implemented but not
  configured with real credentials** in this environment.

There is still **no login/registration screen** — the app bootstraps a token
automatically rather than prompting the user to sign in (see §2).

## 2. Current implementation

### 2.1 Local (dev-mode) authentication

- `POST /api/auth/dev-token` accepts `{ uid?, email?, name? }` and requires at least a
  `uid` or `email`; it returns `{ token, tokenType: 'Bearer', expiresInSeconds, provider: 'dev', warning }`.
- The endpoint is mounted **only** when `NODE_ENV !== 'production'` **and**
  `ALLOW_DEV_AUTH=true` (see `src/routes/index.js`). The environment validator also
  refuses to boot if dev auth is enabled while `NODE_ENV=production`.
- Tokens are HMAC-SHA256 signed with `DEV_AUTH_SECRET` (`src/utils/devToken.js`) and
  valid for **12 hours** (`MAX_AGE_SECONDS = 43200`).
- On the frontend, `bootstrapAuth()` in `src/services/auth/authService.js` requests a
  token using a stable browser-local identity persisted under `auth:dev-identity` in
  `localStorage`, and refreshes a stale token before it expires.

### 2.2 Firebase (production) authentication

- The client is expected to send `Authorization: Bearer <firebase_id_token>`.
- `src/config/firebase.js` initialises the Firebase Admin SDK from
  `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL` and `FIREBASE_PRIVATE_KEY`, and
  `verifyIdToken(token, true)` performs verification **with revocation checking**.
- Error codes are mapped: disabled user → `403`; expired / missing / invalid token →
  `401`; SDK not configured → `401` (`firebase/not-configured`).
- If Firebase credentials are absent, the SDK is not initialised and the middleware
  refuses Firebase-mode requests instead of trusting callers.
- Real Firebase credentials are **not configured** in this environment, so this path is
  unexercised (see §6).

### 2.3 Token storage and injection

`src/services/api/apiClient.js` exposes the auth interface:

| Function | Behaviour |
| --- | --- |
| `setAuthTokenProvider(fn)` | Replaces how the token is obtained (default reads from storage) |
| `setAuthToken(token)` | Persists the token via `storageAdapter` |
| `getAuthToken()` | Returns the current token (via the provider) |
| `clearAuthToken()` | Removes the token |

- Default provider: `() => storageAdapter.get(AUTH_TOKEN_STORAGE_KEY, null)`.
- Storage key: `AUTH_TOKEN_STORAGE_KEY = 'khetbhav:auth:token'` (from `src/config/env.js`).
- When a token is present, `request()` adds `Authorization: Bearer <token>` to every
  outgoing HTTP request.

`bootstrapAuth()` wires this up at startup: it calls `setAuthToken(token)` after the
token is issued and `clearAuthToken()` when a stored dev token is stale.

### 2.4 Session handling

- There is no login UI and no refresh-token flow; the session is the bearer token.
- Dev tokens expire after 12h; `bootstrapAuth()` refreshes them (with a 5-minute margin)
  on the next load. Non-decodable tokens (e.g. real Firebase ID tokens) are treated as
  fresh and left untouched.
- The mock provider (tests) ignores auth entirely.

```mermaid
flowchart TD
    Start["App start (main.jsx)"] --> Boot["bootstrapAuth()"]
    Boot --> Mode{"mock provider or<br/>VITE_FIREBASE_ENABLED?"}
    Mode -- "yes" --> NoOp["no-op (mock / real token handled elsewhere)"]
    Mode -- "no" --> Fresh{"stored dev token<br/>still fresh?"}
    Fresh -- "yes" --> Keep["reuse token"]
    Fresh -- "no" --> Issue["POST /auth/dev-token → setAuthToken(token)"]
    Keep --> Call["apiClient request<br/>Authorization: Bearer <token>"]
    Issue --> Call
    Call --> Server{"Express authenticate"}
    Server -- "no / bad token" --> R401["401 UNAUTHORIZED"]
    Server -- "disabled user" --> R403["403 FORBIDDEN"]
    Server -- "valid" --> Ctx["resolve + provision user → req.user"]
```

## 3. User identity

| Aspect | Value |
| --- | --- |
| Identity source | Verified token claims (`firebase` mode) or local dev identity (`dev` mode) |
| Provider key | `firebaseUid` (Firebase `uid`, or the `dev-<stable-subject>` derived locally) |
| Provisioning | `usersService.provisionUser` finds or creates the local `users` row, a default farm and default preferences on first sight |
| Scoping | Every query is scoped to `req.user.id`; no route trusts a client-supplied id |
| Mock provider | Uses the seeded profile (`DEFAULT_PROFILE` in `src/constants/app.js`, id `user-1`, name `Vinay Deshmukh`) |

## 4. Protected routes

The frontend has no route guard — all React routes render under `AppLayout`. Protection
is enforced by the **backend**: every business route is mounted behind the
`authenticate` middleware.

| Frontend route | Backend protection |
| --- | --- |
| `/` (Dashboard) | Data comes from `authenticate`-protected endpoints |
| `/crops` | `/crops` require bearer token |
| `/diary` | `/transactions` require bearer token |
| `/mandi` | `/mandi/*` require bearer token |
| `/analytics` | Client-side only (no endpoint call) |
| `/alerts` | `/alerts` require bearer token |
| `/settings` | `/me/*` require bearer token |
| `*` (NotFound) | n/a |

`GET /api/health` and `POST /api/auth/dev-token` (local only) are the only public
routes. No frontend route guard, redirect or role check is implemented.

## 5. Role-based access control

**Not implemented.** There are no roles, permissions, or role-gated UI. Authorisation is
limited to *ownership*: a user can only read/write their own rows. The backend enforces
this in the service/repository layer (e.g. mandi prices may only be edited by the user
who recorded them; ingested rows — `recorded_by_user_id = NULL` — are not writable by
ordinary users). RBAC remains a future consideration.

## 6. Firebase authentication integration status

- **Server:** the Firebase Admin SDK is a dependency and `src/config/firebase.js` +
  `src/middleware/authenticate.js` implement ID-token verification (with revocation
  checks). `AUTH_MODE=firebase` is the production default.
- **Client:** no Firebase SDK is installed in the web app. `VITE_FIREBASE_ENABLED`
  (from `src/config/env.js`, default `false`) is consulted by `bootstrapAuth()`, but no
  Firebase sign-in code exists yet.
- **Status:** implemented but **not configured** — no real Firebase project
  credentials are present, so the `firebase` path has never been exercised.
  See [FIREBASE_SUPABASE_INTEGRATION.md](./FIREBASE_SUPABASE_INTEGRATION.md).

## 7. Token verification and scoping (implemented)

The requirements that were previously "future work" are now implemented:

1. **Issuance** — `POST /api/auth/dev-token` issues local dev tokens; production
   expects Firebase-issued ID tokens.
2. **Attachment** — the frontend attaches the token via `apiClient` (`Authorization:
   Bearer`), populated by `bootstrapAuth()` / `setAuthToken()`.
3. **Verification** — `authenticate` verifies the token on **every** business route and
   rejects invalid/expired tokens with `401` (disabled users get `403`).
4. **Scoping** — every query is scoped to the verified `req.user`; resources are not
   readable across users (covered by the `isolation` test suite).
5. **Refresh/expiry** — dev tokens are refreshed when stale; `clearAuthToken()` removes
   a token.
6. **Protected endpoints** — `/crops`, `/transactions`, `/mandi*`, `/alerts`,
   `/dashboard`, `/analytics`, `/users/me` and `/me/*` are all authenticated (see
   [API_REQUIREMENTS.md](./API_REQUIREMENTS.md)).

Still outstanding: a real **login/registration screen** and a **frontend route guard**
(the app auto-bootstraps a token instead).

## 8. Security notes

- **No route trusts a client-supplied user id** — identity comes only from the verified
  token.
- Firebase Admin credentials, the Supabase service-role key and `DATABASE_URL` are
  **server-side only** and are never sent to the browser.
- Production fail-fast rules in `src/config/environment.js` refuse to boot if dev auth
  is enabled, if the memory driver is used, or if `AUTH_MODE=firebase` but Firebase
  credentials are missing.
- Dev auth is an explicitly isolated local testing strategy; the dev-token endpoint is
  unmountable in production.
- Do not add secrets to source files; provide them through environment variables.

## 9. Known limitations

- No login/registration UI and no frontend route guard — the client auto-bootstraps a
  local dev identity.
- Firebase Authentication is implemented server-side but has **no real credentials**;
  the production path is unexercised.
- No roles, permissions or role-gated UI; authorisation is ownership-only.
- The dev auth path (HMAC local tokens) is a development convenience, not a production
  identity provider.
