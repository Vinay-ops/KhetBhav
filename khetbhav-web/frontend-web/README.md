# KhetBhav Web (frontend-web)

React + Vite single-page application for the KhetBhav agricultural financial
management platform. It talks to the KhetBhav API for authentication and all
business data. Firebase and database configuration stay on the backend; the
frontend only needs the backend API URL.

- **Framework:** React 19 + Vite 8
- **Routing:** react-router-dom 7
- **Styling:** Tailwind CSS 4 (approved Google Stitch design, unchanged)
- **Charts:** Recharts
- **Auth:** Backend-proxied authentication; no Firebase SDK or credentials in the browser
- **API access:** single centralized client (`src/services/api/apiClient.js`)
- **Tests:** Vitest + jsdom
- **Hosting:** Vercel

---

## 1. Architecture

```text
src/
├── components/        # Presentational + feature components (UI only)
│   └── auth/          # AuthGate, AuthScreen (backend-proxied sign-in)
├── config/env.js      # Centralized, env-based configuration (no hardcoding)
├── context/           # React context providers (crops, diary, mandi, alerts, settings, toast)
├── pages/             # Route-level screens (dashboard, crops, diary, mandi, alerts, …)
├── routes/            # Route table + path constants
├── services/
│   ├── api/           # apiClient (base URL, tokens, errors) + ApiError
│   ├── auth/          # Backend auth service and token handling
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

> `.env` is **git-ignored**. Only `.env.example` is committed.

---

## 4. Authentication and API integration

1. `authService.js` sends sign-in, registration, password-reset, and refresh
   requests to the backend using `VITE_API_BASE_URL`.
2. `apiClient.js` sends the backend-issued access token as
   `Authorization: Bearer <token>` and retries once after a `401` refresh.
3. `AuthGate` gates the app: loading state → sign-in screen → application.

Firebase credentials, database credentials, and token verification stay on the
backend. Configure only `VITE_API_BASE_URL` in the frontend's Vercel project,
pointing to the deployed backend API including its `/api` prefix.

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
   - `VITE_API_BASE_URL` = `/api` (the Vercel rewrite proxies this to the
     Cloudflare Worker and avoids browser CORS restrictions)
4. Deploy. Every push to `Web` triggers a production deployment.

Do not commit real values — configure them in the Vercel dashboard.

### Post-deploy check

- The dashboard loads and reflects real API data (no mock records).
- Sign-in works and API requests carry the backend-issued access token.
- Add the deployment origin to the backend's `CORS_ORIGINS` Worker variable.
