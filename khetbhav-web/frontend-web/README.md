# KhetBhav Web (frontend-web)

React + Vite single-page application for the KhetBhav agricultural financial
management platform. It talks to the KhetBhav Express API (deployed on
Cloudflare Workers), authenticates users with Firebase Authentication, and
persists nothing locally except an auth token — all business data comes from the
backend and Supabase PostgreSQL.

- **Framework:** React 19 + Vite 8
- **Routing:** react-router-dom 7
- **Styling:** Tailwind CSS 4 (approved Google Stitch design, unchanged)
- **Charts:** Recharts
- **Auth:** Firebase Authentication (client SDK) — ID tokens sent to the API
- **API access:** single centralized client (`src/services/api/apiClient.js`)
- **Tests:** Vitest + jsdom
- **Hosting:** Vercel

---

## 1. Architecture

```text
src/
├── components/        # Presentational + feature components (UI only)
│   └── auth/          # AuthGate, AuthScreen (Firebase sign-in)
├── config/env.js      # Centralized, env-based configuration (no hardcoding)
├── context/           # React context providers (crops, diary, mandi, alerts, settings, toast)
├── pages/             # Route-level screens (dashboard, crops, diary, mandi, alerts, …)
├── routes/            # Route table + path constants
├── services/
│   ├── api/           # apiClient (base URL, tokens, errors) + ApiError
│   ├── auth/          # Firebase client + authService (token provider)
│   ├── crops|diary|mandi|alerts|settings/  # Domain services (HTTP provider)
│   └── mock/          # Test-only provider (unit tests) — never used in production
└── utils/             # Pure helpers (finance, format, validation, …)
```

Every domain service selects its provider from configuration:

```js
export const cropsService = useMockProvider ? mockProvider : httpProvider;
```

`VITE_DATA_PROVIDER=http` (the default) makes every service call the real API
through `apiClient`. The mock provider is only activated when a test run sets
`VITE_DATA_PROVIDER=mock` (see `vite.config.js`); there is **no silent mock
fallback** in the running application.

---

## 2. Local development

```bash
cd khetbhav-web/frontend-web
npm install
cp .env.example .env      # then edit values
npm run dev               # http://localhost:5173
```

Point `VITE_API_BASE_URL` at your local backend (`http://localhost:5000/api`) or
at the deployed Cloudflare Worker.

### Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Vite dev server with HMR. |
| `npm run build` | Production build to `dist/`. |
| `npm run preview` | Serve the production build locally. |
| `npm test` | Vitest suite (runs with the isolated mock provider). |
| `npm run test:watch` | Vitest in watch mode. |
| `npm run lint` | Oxlint. |

---

## 3. Environment variables

Only `VITE_`-prefixed variables reach the browser bundle, so **never put secrets
here**. See [.env.example](.env.example) for the annotated list.

| Variable | Purpose |
| --- | --- |
| `VITE_API_BASE_URL` | Base URL of the KhetBhav API (no trailing slash), e.g. `https://khetbhav-api.<account>.workers.dev/api`. |
| `VITE_API_TIMEOUT_MS` | Per-request timeout (default `15000`). |
| `VITE_DATA_PROVIDER` | `http` (default, running app) or `mock` (unit tests only). |
| `VITE_FIREBASE_API_KEY` | Firebase web config (public). |
| `VITE_FIREBASE_AUTH_DOMAIN` | Firebase web config (public). |
| `VITE_FIREBASE_PROJECT_ID` | Firebase web config (public). |
| `VITE_FIREBASE_STORAGE_BUCKET` | Firebase web config (public). |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Firebase web config (public). |
| `VITE_FIREBASE_APP_ID` | Firebase web config (public). |

Firebase Authentication turns on automatically once API key, auth domain,
project id and app id are present. When they are missing the app shows an
"authentication not configured" screen instead of fabricating credentials.

> `.env` is **git-ignored**. Only `.env.example` is committed.

---

## 4. Authentication and API integration

1. `firebaseClient.js` initialises Firebase only when the web config is complete.
2. `authService.js` subscribes to auth state and registers
   `setAuthTokenProvider(getIdToken)` with the API client.
3. `apiClient.js` injects `Authorization: Bearer <idToken>` on every request and,
   on a `401`, force-refreshes the token and retries once.
4. `AuthGate` gates the app: loading state → sign-in screen → application.

The backend (Express on Cloudflare Workers) verifies the ID token and enforces
ownership on every user-specific record. The frontend never holds backend
secrets.

---

## 5. Testing

```bash
npm test        # unit tests (mock provider, no network)
npm run build   # production build
npm run lint    # static checks
```

The suite covers finance calculations, form validation, service CRUD against the
mock provider, and the auth service's "not configured" behaviour.

---

## 6. Deploying to Vercel

The web app is deployed to Vercel from the existing **`Web`** branch.

1. Import the GitHub repository `Vinay-ops/KhetBhav` into Vercel.
2. Configure:
   - **Production branch:** `Web`
   - **Root directory:** `khetbhav-web/frontend-web`
   - **Framework preset:** Vite
   - **Build command:** `npm run build`
   - **Output directory:** `dist`
   (`vercel.json` in this folder records the framework, build, output and the SPA
   rewrite so client-side routes resolve to `index.html`.)
3. Add the environment variables under **Settings → Environment Variables**
   (Production):
   - `VITE_API_BASE_URL` = the deployed Cloudflare Worker URL, e.g.
     `https://khetbhav-api.<account>.workers.dev/api`
   - `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`,
     `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`,
     `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`
4. Deploy. Every push to `Web` triggers a production deployment.

Do not commit real values — configure them in the Vercel dashboard.

### Post-deploy check

- The dashboard loads and reflects real API data (no mock records).
- Sign-in works and API requests carry the Firebase ID token.
- Add the deployment origin to the backend's `CORS_ORIGINS` Worker variable.
