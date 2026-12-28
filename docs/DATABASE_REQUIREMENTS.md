# Database Requirements

This document describes the **implemented** PostgreSQL data model for KhetBhav
(defined in `khetbhav-backend/migrations/`) and the layers that enforce
ownership over it. It reflects the actual schema, Row Level Security (RLS)
policies and the migration runner — not a proposal.

> **Status.** The schema is implemented as 11 tables (`migrations/001_init.sql`)
> with RLS (`migrations/002_rls.sql`) and an idempotent runner
> (`migrations/run.js`). The API can run on either the **PostgreSQL driver** or
> the **in-memory driver** (dev/tests) from the same table descriptors. The
> PostgreSQL driver is implemented but has **not** been integration-tested
> against a live database in this environment — automated tests run on the
> memory driver. The React app talks to the API over HTTP by default
> (`VITE_DATA_PROVIDER=http`); its legacy browser-storage mock provider is now
> reserved for unit tests.

Column names below are the **database (snake_case)** names; the API layer maps
them to camelCase via the shared descriptors (`src/repositories/descriptors.js`).

## 1. Entity overview

```mermaid
erDiagram
    users ||--|| user_preferences : "has"
    users ||--o{ farms : "owns"
    users ||--o{ crops : "grows"
    farms ||--o{ crops : "groups"
    crops ||--o| crop_seasons : "season row"
    crops ||--o{ expenses : "has"
    crops ||--o{ sales : "has"
    users ||--o{ expenses : "records"
    users ||--o{ sales : "records"
    mandi_markets ||--o{ mandi_prices : "quotes"
    users ||--o{ mandi_prices : "records (recorded_by_user_id)"
    users ||--o{ price_alerts : "configures"
    price_alerts ||--o{ notifications : "produces"
```

The 11 tables: `users`, `user_preferences`, `farms`, `crops`, `crop_seasons`,
`expenses`, `sales`, `mandi_markets`, `mandi_prices`, `price_alerts`,
`notifications`.

Notes:

- `pgcrypto` is created first (`CREATE EXTENSION IF NOT EXISTS "pgcrypto"`) so
  `gen_random_uuid()` is available for primary keys.
- Expense and Sale are **two tables** (`expenses`, `sales`) exposed through one
  unified "transaction" API shape distinguished by `type`.
- Enumerations (`season`, `cultivation_status`, `condition`, categories, units)
  are enforced by **Zod at the API boundary**, not by `CHECK` constraints in
  SQL. The schema stores them as `TEXT`. (Money/quantity/positive constraints
  *are* expressed as SQL `CHECK`s — see each table.)
- `mandi_markets` is shared reference data (no `user_id`); `mandi_prices` rows
  record who entered them via `recorded_by_user_id`.

## 2. `users`

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | UUID | PRIMARY KEY, DEFAULT `gen_random_uuid()` |
| `firebase_uid` | TEXT | NOT NULL, UNIQUE |
| `email` | TEXT | nullable |
| `name` | TEXT | NOT NULL DEFAULT `''` |
| `mobile` | TEXT | NOT NULL DEFAULT `''` |
| `short_name` | TEXT | NOT NULL DEFAULT `''` |
| `state` | TEXT | NOT NULL DEFAULT `''` |
| `district` | TEXT | NOT NULL DEFAULT `''` |
| `village` | TEXT | NOT NULL DEFAULT `''` |
| `avatar_url` | TEXT | NOT NULL DEFAULT `''` |
| `disabled` | BOOLEAN | NOT NULL DEFAULT `FALSE` |
| `created_at` | TIMESTAMPTZ | NOT NULL DEFAULT `NOW()` |
| `updated_at` | TIMESTAMPTZ | NOT NULL DEFAULT `NOW()` |

`firebase_uid` is the verified identity subject; the API provisions a row on
first authenticated request (`usersService.provisionUser`). `disabled` accounts
are rejected with 403.

## 3. `user_preferences`

Keyed **by user id** (one row per user).

| Column | Type | Constraints |
| --- | --- | --- |
| `user_id` | UUID | PRIMARY KEY, REFERENCES `users(id)` ON DELETE CASCADE |
| `language` | TEXT | NOT NULL DEFAULT `'en'` |
| `theme` | TEXT | NOT NULL DEFAULT `'light'` |
| `currency` | TEXT | NOT NULL DEFAULT `'INR'` |
| `unit` | TEXT | NOT NULL DEFAULT `'qtl'` |
| `notify_in_app` | BOOLEAN | NOT NULL DEFAULT `TRUE` |
| `notify_push` | BOOLEAN | NOT NULL DEFAULT `TRUE` |
| `notify_price_alerts` | BOOLEAN | NOT NULL DEFAULT `TRUE` |
| `notify_weekly_summary` | BOOLEAN | NOT NULL DEFAULT `FALSE` |
| `created_at` | TIMESTAMPTZ | NOT NULL DEFAULT `NOW()` |
| `updated_at` | TIMESTAMPTZ | NOT NULL DEFAULT `NOW()` |

## 4. `farms`

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | UUID | PRIMARY KEY, DEFAULT `gen_random_uuid()` |
| `user_id` | UUID | NOT NULL, REFERENCES `users(id)` ON DELETE CASCADE |
| `name` | TEXT | NOT NULL DEFAULT `'My Farm'` |
| `village` | TEXT | NOT NULL DEFAULT `''` |
| `district` | TEXT | NOT NULL DEFAULT `''` |
| `state` | TEXT | NOT NULL DEFAULT `''` |
| `total_area_acres` | NUMERIC(12,2) | NOT NULL DEFAULT 0 |
| `created_at` | TIMESTAMPTZ | NOT NULL DEFAULT `NOW()` |
| `updated_at` | TIMESTAMPTZ | NOT NULL DEFAULT `NOW()` |

Index: `idx_farms_user_id (user_id)`.

A default "My Farm" row is created lazily per user. The merged profile's
`primaryFarm` and `totalLandAcres` map to this table's `name` and
`total_area_acres`.

## 5. `crops`

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | UUID | PRIMARY KEY, DEFAULT `gen_random_uuid()` |
| `user_id` | UUID | NOT NULL, REFERENCES `users(id)` ON DELETE CASCADE |
| `farm_id` | UUID | REFERENCES `farms(id)` ON DELETE SET NULL |
| `name` | TEXT | NOT NULL |
| `variety` | TEXT | NOT NULL DEFAULT `''` |
| `season` | TEXT | NOT NULL |
| `cultivation_status` | TEXT | NOT NULL |
| `area_acres` | NUMERIC(12,2) | NOT NULL DEFAULT 0 |
| `sowing_date` | DATE | nullable |
| `expected_harvest_date` | DATE | nullable |
| `location` | TEXT | NOT NULL DEFAULT `''` |
| `farm_name` | TEXT | NOT NULL DEFAULT `''` |
| `image_url` | TEXT | NOT NULL DEFAULT `''` |
| `created_at` | TIMESTAMPTZ | NOT NULL DEFAULT `NOW()` |
| `updated_at` | TIMESTAMPTZ | NOT NULL DEFAULT `NOW()` |

Indexes: `idx_crops_user_id (user_id)`, `idx_crops_season (season)`,
`idx_crops_status (cultivation_status)`.

`season` ∈ `kharif | rabi | zaid` and `cultivation_status` ∈
`planned | sown | growing | harvested` are validated in Zod, not by a SQL
`CHECK`. `farm_id` is nullable and set to `NULL` if its farm is removed.

## 6. `crop_seasons`

One row per crop (season + year roll-up), kept in step by `cropsService`.

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | UUID | PRIMARY KEY, DEFAULT `gen_random_uuid()` |
| `user_id` | UUID | NOT NULL, REFERENCES `users(id)` ON DELETE CASCADE |
| `crop_id` | UUID | NOT NULL, REFERENCES `crops(id)` ON DELETE CASCADE |
| `season` | TEXT | NOT NULL |
| `year` | INTEGER | NOT NULL |
| `area_acres` | NUMERIC(12,2) | NOT NULL DEFAULT 0 |
| `created_at` | TIMESTAMPTZ | NOT NULL DEFAULT `NOW()` |
| `updated_at` | TIMESTAMPTZ | NOT NULL DEFAULT `NOW()` |

Constraints: `CONSTRAINT uq_crop_seasons_crop UNIQUE (crop_id)` (one season row
per crop). Index: `idx_crop_seasons_user_id (user_id)`.

## 7. `expenses`

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | UUID | PRIMARY KEY, DEFAULT `gen_random_uuid()` |
| `user_id` | UUID | NOT NULL, REFERENCES `users(id)` ON DELETE CASCADE |
| `crop_id` | UUID | REFERENCES `crops(id)` ON DELETE CASCADE (nullable) |
| `category_id` | TEXT | NOT NULL |
| `description` | TEXT | NOT NULL DEFAULT `''` |
| `amount` | NUMERIC(14,2) | NOT NULL, CHECK `amount >= 0` |
| `txn_date` | DATE | NOT NULL |
| `created_at` | TIMESTAMPTZ | NOT NULL DEFAULT `NOW()` |
| `updated_at` | TIMESTAMPTZ | NOT NULL DEFAULT `NOW()` |

Indexes: `idx_expenses_user_id`, `idx_expenses_crop_id`,
`idx_expenses_txn_date`.

## 8. `sales`

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | UUID | PRIMARY KEY, DEFAULT `gen_random_uuid()` |
| `user_id` | UUID | NOT NULL, REFERENCES `users(id)` ON DELETE CASCADE |
| `crop_id` | UUID | REFERENCES `crops(id)` ON DELETE CASCADE (nullable) |
| `description` | TEXT | NOT NULL DEFAULT `''` |
| `quantity` | NUMERIC(14,3) | NOT NULL DEFAULT 0, CHECK `quantity >= 0` |
| `unit` | TEXT | NOT NULL DEFAULT `'qtl'` |
| `price_per_unit` | NUMERIC(14,2) | NOT NULL DEFAULT 0, CHECK `price_per_unit >= 0` |
| `amount` | NUMERIC(14,2) | NOT NULL, CHECK `amount >= 0` |
| `txn_date` | DATE | NOT NULL |
| `mandi` | TEXT | NOT NULL DEFAULT `''` |
| `buyer` | TEXT | NOT NULL DEFAULT `''` |
| `created_at` | TIMESTAMPTZ | NOT NULL DEFAULT `NOW()` |
| `updated_at` | TIMESTAMPTZ | NOT NULL DEFAULT `NOW()` |

Indexes: `idx_sales_user_id`, `idx_sales_crop_id`, `idx_sales_txn_date`.

### Sale amount rule

For a sale, `amount` is always derived server-side as
`roundCurrency(quantity × pricePerUnit)` (`transactionsService.insertSale` /
`update`). The client cannot set it independently, so the ledger can never drift
from the entered quantity and price.

## 9. `mandi_markets`

Shared market reference data (no `user_id`).

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | UUID | PRIMARY KEY, DEFAULT `gen_random_uuid()` |
| `name` | TEXT | NOT NULL |
| `district` | TEXT | NOT NULL DEFAULT `''` |
| `state` | TEXT | NOT NULL DEFAULT `''` |
| `created_at` | TIMESTAMPTZ | NOT NULL DEFAULT `NOW()` |
| `updated_at` | TIMESTAMPTZ | NOT NULL DEFAULT `NOW()` |

Constraints: `CONSTRAINT uq_mandi_markets_name_location UNIQUE (name, district,
state)`. Rows are created on demand when a price is recorded
(`mandiService.ensureMarket`).

## 10. `mandi_prices`

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | UUID | PRIMARY KEY, DEFAULT `gen_random_uuid()` |
| `mandi_id` | UUID | REFERENCES `mandi_markets(id)` ON DELETE SET NULL |
| `mandi_name` | TEXT | NOT NULL |
| `district` | TEXT | NOT NULL DEFAULT `''` |
| `state` | TEXT | NOT NULL DEFAULT `''` |
| `commodity` | TEXT | NOT NULL |
| `variety` | TEXT | NOT NULL DEFAULT `'Local'` |
| `min_price` | NUMERIC(14,2) | nullable |
| `max_price` | NUMERIC(14,2) | nullable |
| `modal_price` | NUMERIC(14,2) | NOT NULL, CHECK `modal_price >= 0` |
| `transport_cost_per_qtl` | NUMERIC(14,2) | NOT NULL DEFAULT 0 |
| `price_date` | DATE | nullable |
| `distance_km` | NUMERIC(10,2) | NOT NULL DEFAULT 0 |
| `source` | TEXT | NOT NULL DEFAULT `'Manual entry'` |
| `is_demonstration` | BOOLEAN | NOT NULL DEFAULT `FALSE` |
| `recorded_by_user_id` | UUID | REFERENCES `users(id)` ON DELETE SET NULL |
| `created_at` | TIMESTAMPTZ | NOT NULL DEFAULT `NOW()` |
| `updated_at` | TIMESTAMPTZ | NOT NULL DEFAULT `NOW()` |

Indexes: `idx_mandi_prices_commodity`, `idx_mandi_prices_price_date`,
`idx_mandi_prices_recorder (recorded_by_user_id)`.

Provenance:

- Manually entered rows: `source = 'Manual entry'`, `is_demonstration = FALSE`,
  `recorded_by_user_id` = the recorder.
- Demonstration rows: `source = 'Demonstration data'`, `is_demonstration = TRUE`.
- Ingested rows (future government feed): `recorded_by_user_id = NULL`.

The API allows update/delete only by the recording user (others get 403); rows
with no recorder are not writable by ordinary users.

## 11. `price_alerts`

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | UUID | PRIMARY KEY, DEFAULT `gen_random_uuid()` |
| `user_id` | UUID | NOT NULL, REFERENCES `users(id)` ON DELETE CASCADE |
| `crop_name` | TEXT | NOT NULL |
| `mandi` | TEXT | NOT NULL DEFAULT `''` |
| `condition` | TEXT | NOT NULL DEFAULT `'above'` |
| `target_price` | NUMERIC(14,2) | NOT NULL, CHECK `target_price > 0` |
| `current_price` | NUMERIC(14,2) | NOT NULL DEFAULT 0 |
| `enabled` | BOOLEAN | NOT NULL DEFAULT `TRUE` |
| `last_triggered_at` | TIMESTAMPTZ | nullable |
| `last_triggered_price` | NUMERIC(14,2) | nullable |
| `created_at` | TIMESTAMPTZ | NOT NULL DEFAULT `NOW()` |
| `updated_at` | TIMESTAMPTZ | NOT NULL DEFAULT `NOW()` |

Index: `idx_price_alerts_user_id (user_id)`.

`condition` ∈ `above | below` (Zod). `last_triggered_at` /
`last_triggered_price` are set when the alert condition is met during
evaluation.

## 12. `notifications`

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | UUID | PRIMARY KEY, DEFAULT `gen_random_uuid()` |
| `user_id` | UUID | NOT NULL, REFERENCES `users(id)` ON DELETE CASCADE |
| `alert_id` | UUID | REFERENCES `price_alerts(id)` ON DELETE SET NULL |
| `type` | TEXT | NOT NULL |
| `title` | TEXT | NOT NULL DEFAULT `''` |
| `body` | TEXT | NOT NULL DEFAULT `''` |
| `payload` | JSONB | nullable |
| `status` | TEXT | NOT NULL DEFAULT `'unread'` |
| `created_at` | TIMESTAMPTZ | NOT NULL DEFAULT `NOW()` |
| `updated_at` | TIMESTAMPTZ | NOT NULL DEFAULT `NOW()` |

Index: `idx_notifications_user_id (user_id)`.

`payload` is a JSON document (e.g. the triggering crop/mandi/prices). In-app
notifications are persisted here; **no push delivery is wired** — the API never
reports a push as delivered (`notificationsService.sendPush` returns
`{ delivered: false }`).

## 13. Money, quantities and timestamps

- **Money** uses `NUMERIC(14,2)` (`amount`, prices, costs).
- **Quantities** use `NUMERIC(14,3)` (`quantity`).
- The PostgreSQL driver coerces types so the API always emits plain JSON:
  `DATE` → `'YYYY-MM-DD'` string, `NUMERIC` → `Number`, `TIMESTAMP[TZ]` → ISO
  string (`src/config/database.js`).
- Every table has `created_at` / `updated_at` (TIMESTAMPTZ, default `NOW()`).
  The repository layer stamps `createdAt`/`updatedAt` on insert/update.

## 14. Row Level Security (`002_rls.sql`)

RLS is enabled on **all 11 tables** as defence in depth. The current user is
supplied out-of-band per transaction:

```sql
SELECT set_config('app.current_user_id', '<uuid>', true);
```

Policies:

- `users` — `id = current_setting('app.current_user_id', true)::uuid` (read and
  write).
- `user_preferences` — `user_id = current_setting(...)` (read and write).
- Generic user-owned tables (`farms`, `crops`, `crop_seasons`, `expenses`,
  `sales`, `price_alerts`, `notifications`) — `user_id = current_setting(...)`
  (read and write), applied by a `DO $$ … FOREACH … $$` loop.
- `mandi_markets` — `FOR SELECT USING (true)`: shared, readable by all; writes
  happen only through the API.
- `mandi_prices` — `FOR SELECT USING (true)`: readable by all. A write policy
  restricts modification to `recorded_by_user_id = current_setting(...)` (so
  ingested rows with a `NULL` recorder are not writable by ordinary users).

When the session setting is absent, `current_setting(..., true)` yields `NULL`
and every comparison is `NULL` — access is **denied (fail-closed)**.

> **Important.** The API connects with the Supabase **`service_role`**, which
> **bypasses RLS by design**. RLS is therefore a second line of defence for any
> future/direct database access with a non-bypass role; it is **not** what
> protects the running API. See §16.

## 15. Migration runner

`migrations/run.js` (invoked via `npm run migrate`):

- Reads `DATABASE_URL` (required) and `DATABASE_SSL` from the environment.
- Ensures a `schema_migrations` bookkeeping table
  (`filename TEXT PRIMARY KEY, applied_at TIMESTAMPTZ DEFAULT NOW()`).
- Applies every `*.sql` file in the directory **in filename order**, each inside
  a transaction (BEGIN / COMMIT, ROLLBACK on error).
- Is **idempotent**: files already recorded in `schema_migrations` are skipped.
  Re-running is safe.

## 16. Ownership enforcement — two layers

Ownership is enforced in **two independent layers**:

1. **Service / repository layer (primary, always active).** Identity comes from
   the verified bearer token (`src/middleware/authenticate.js`) — never a
   client-supplied id. Services scope every read/write by the resolved
   `userId`, and repository calls accept a `{ userId }` filter. Cross-user
   reads/updates/deletes are hidden as **404** (the resource simply does not
   exist for that user); cross-user references *inside* a write (e.g. a
   `cropId`/`farmId` owned by someone else) are rejected as **400**.
2. **Row Level Security (defence in depth).** The policies in §14 constrain any
   database access that presents a `app.current_user_id`, for the case a
   non-bypass role ever connects directly.

Because the API uses the `service_role` (which bypasses RLS), **layer 1 is what
actually protects the API today**; layer 2 guards direct/non-bypass access.

## 17. Repository abstraction and drivers

`src/repositories/descriptors.js` holds one descriptor per entity (physical
table, camelCase columns, primary key, JSON columns). Both drivers derive from
it so behaviour is identical at the repository boundary:

- `src/repositories/memory/index.js` — in-memory store used for local
  development and the automated test suite (never allowed in production;
  enforced in `src/config/environment.js`).
- `src/repositories/postgres/index.js` — generates SQL (SELECT/INSERT/UPDATE/
  DELETE, camelCase↔snake_case mapping, JSON encoding) against the `pg`
  connection in `src/config/database.js`.

> The PostgreSQL driver is **implemented but has not been integration-tested
> against a live database** in this environment. The Jest suite runs on the
> memory driver, so the SQL paths are exercised only structurally. Before
> relying on it in production, run the migrations and an end-to-end pass against
> a real PostgreSQL/Supabase instance.

## 18. Relationship to the frontend

The React web app no longer persists business data in the browser by default.
Its services call the backend over HTTP (`VITE_DATA_PROVIDER=http`); the
in-browser mock provider (which seeded sample `crops` / `transactions` /
`mandi` / `alerts` / `profile` data under the `khetbhav:` storage namespace) is
now reserved for unit tests only. Sample data for the running app is instead
produced server-side by the development-only demonstration seeder
(`POST …/reset-demo`), and is always labelled with `is_demonstration` /
`source`.

## 19. Known limitations

- **Live price ingestion** — no government/market feed is connected; the
  ingestion boundary (`ingestGovernmentPrice`) requires `verified: true` and is
  not wired to a scheduler. Ingestion rows would carry `recorded_by_user_id =
  NULL`.
- **Notification delivery** — only in-app notification *records* are persisted;
  push/email/SMS and a notification-list endpoint are not implemented, and there
  is no background alert-evaluation job (evaluation happens on API reads/writes).
- **Enum checks** — season/status/condition/category values are enforced in the
  API (Zod), not by SQL `CHECK` constraints; a direct database writer could
  insert other values.
- **RLS role** — the connecting `service_role` bypasses RLS, so the SQL policies
  are not the active guard for the API (§16).
- **PostgreSQL driver** — implemented, not integration-tested against a live DB
  (§17).
- **Soft delete** — not implemented; deletes are hard deletes (crop deletion is
  additionally guarded by the `?force=true` confirmation in the API layer, which
  is a service behaviour, not a database feature).
