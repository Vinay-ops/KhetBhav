# KhetBhav Project Audit

**Audit Date:** 2026-12-29  
**Frontend:** `frontend-web` (branch `Web`, deployed at `https://khetbhav.vercel.app`)  
**Backend:** `KhetBhav-backend-push/khetbhav-backend` (branch `backend-push` -> `origin/Backend`, deployed at `https://khetbhav.vbhogal5.workers.dev`)

---

## 1. Summary Classification

| Area | Check | Status | Notes |
| --- | --- | --- | --- |
| **Database & Hyperdrive** | Hyperdrive `acae8b1df9e548d39aad1e37e7fbc985` origin port `5432` | **PASS** | `aws-0-eu-west-1.pooler.supabase.com:5432` |
| **Database & Hyperdrive** | Worker `/api/health` (`database.connected: true`) | **PASS** | HTTP `200 OK` |
| **Database & Hyperdrive** | Vercel `/api/health` proxy | **PASS** | HTTP `200 OK` |
| **Security & Auth** | Unauthenticated `/api/crops`, `/api/transactions`, `/api/dashboard`, `/api/alerts` | **PASS** | All return HTTP `401` |
| **Security & Auth** | Invalid Bearer token on `/api/crops` | **PASS** | Returns HTTP `401` |
| **Security & Auth** | Cross-user isolation with two separate test accounts | **BLOCKED** | Only one signed-in account (`vbhogal5@gmail.com`) available in browser; no second test account credentials provided |
| **Live Authenticated APIs** | `/api/auth/refresh`, `/api/me/profile`, `/api/alerts`, `/api/alerts/history`, `/api/mandi/rates`, `/api/mandi/history`, `/api/transactions`, `/api/crops` | **PASS** | All returned HTTP `200` or `304` in live browser session |
| **Live Authenticated APIs** | CRUD create/update/delete on production | **BLOCKED** | Skipped to avoid mutating real user (`vbhogal5@gmail.com`) data without a dedicated test account |
| **Live Website (All 7 Screens)** | Dashboard, My Crops, Crop Diary, Mandi Prices, Profit Analysis, Price Alerts, Settings | **PASS** | `0` console errors, `0` network errors, real API data loaded |
| **i18n (Marathi)** | Mandi Prices table headers (`mandi.distance`, `mandi.modalPrice`, `mandi.updated`) | **PASS (Fixed)** | Added Marathi translations in `src/locales/mr.js` (`अंतर`, `सर्वाधिक भाव`, `अद्ययावत`) |
| **Automated Tests** | Backend (`npm test`) | **PASS** | 10/10 suites, 73/73 tests |
| **Automated Tests** | Frontend (`npm test`) | **PASS** | 4/4 files, 56/56 tests |
| **Frontend Lint & Build** | `npm run lint` & `npm run build` | **PASS** | 0 lint errors (12 warnings); build succeeded in 500ms |
| **Uncommitted Backend Change** | `src/config/database.js` (`createWorkerClient` + pool timeouts) | **PASS (Verified)** | `createWorkerClient()` is unused and unexported; deployed Worker does not depend on it |

---

## 2. Live Website Verification (`https://khetbhav.vercel.app`)

Signed in as `vbhogal5` (`vbhogal5@gmail.com`), `0` console errors/warnings, `0` network errors:

1. **Dashboard (`/`):** Empty state (`₹0`, `0` crops, `0` transactions). Mandi Price Snapshot shows sample/demonstration data labeled `"नमुना डेटा"` (Sample Data).
2. **My Crops (`/crops`):** Empty state (`0` active crops). No mock data or errors.
3. **Crop Diary (`/diary`):** Empty state (`0` transactions). No mock data or errors.
4. **Mandi Prices (`/mandi`):** Displays notice that prices are sample preview data, not live government mandi prices. **Issue:** 3 table column headers render raw keys (`mandi.distance`, `mandi.modalPrice`, `mandi.updated`) in Marathi.
5. **Profit Analysis (`/analytics`):** Empty state ("not enough data for analysis"). No mock data or errors.
6. **Price Alerts (`/alerts`):** Empty state (`0` alerts) with notice that push/SMS delivery is not active yet.
7. **Settings (`/settings`):** Displays profile (`vbhogal5`, `vbhogal5@gmail.com`), farm (`My Farm`), language (`मराठी`), and `"नमुना डेटा रीसेट करा"` (Reset Sample Data).

---

## 3. Uncommitted Backend Change (`src/config/database.js`)

- `createWorkerClient()` is defined in `KhetBhav-backend-push/khetbhav-backend/src/config/database.js` but is **not exported** and **not called** anywhere.
- `idleTimeoutMillis` (`1000` ms on Workers) and `connectionTimeoutMillis` (`5000` ms) were added to `getPool()`.
- The deployed Worker at `https://khetbhav.vbhogal5.workers.dev` already connects to Supabase via Hyperdrive and returns HTTP 200 on `/api/health`, confirming it does not depend on `createWorkerClient()`.

---

## 4. Recommended Next Fixes

1. Provide two dedicated test accounts if live cross-user isolation and production CRUD smoke tests are required.
2. Decide whether to discard `createWorkerClient()` or commit the pool timeout tuning in `src/config/database.js` on branch `backend-push`.
