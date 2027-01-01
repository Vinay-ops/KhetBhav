// Cloudflare Workers entry point.
//
// The very same Express application (`createApp`) is deployed to Cloudflare by
// bridging Node's `http` server model to the Workers `fetch` handler through
// the official Express integration: `httpServerHandler` from `cloudflare:node`.
//
// `app.listen()` is only used to register the server inside the Workers runtime
// (the bridge intercepts it) — no real TCP port is opened and no long-running
// `app.listen()` process is used as the deployment entry point. Local Node
// development keeps using `src/server.js`.
//
// Required Workers configuration (see wrangler.jsonc):
//   - compatibility_flags: ["nodejs_compat"]
//   - compatibility_date on/after 2025-09-01 (auto-enables the Node HTTP
//     server modules required by Express).
//
// Runtime configuration (DATABASE_URL, Firebase credentials, ...) is
// supplied through Worker variables and secrets, never committed to the repo.

import { httpServerHandler } from 'cloudflare:node';
import { env } from 'cloudflare:workers';

// Internal port used only by the Workers bridge (not exposed publicly).
const PORT = 8080;

// Mark the runtime explicitly so `src/config/environment.js` can select
// Worker-safe implementations (e.g. jose-based Firebase token verification)
// without relying solely on user-agent sniffing.
process.env.KHETBHAV_RUNTIME = 'workers';

// Bridge Worker bindings (vars + secrets) into `process.env` BEFORE the
// application modules are evaluated, so `src/config/environment.js` reads the
// Cloudflare-provided configuration exactly like it reads a local `.env`.
//
// Bindings take precedence over any value the runtime pre-populates. Wrangler
// also `define`s `process.env.NODE_ENV` as a compile-time constant ("development"
// under `wrangler dev`, "production" under `wrangler deploy`), which already
// matches the value the app expects on each runtime.
//
// IMPORTANT: Hyperdrive's `.connectionString` property triggers async I/O which
// Cloudflare disallows in global scope (at version-upload time). The Hyperdrive
// binding is therefore skipped here and its connection string is read lazily on
// the first request inside `src/app.js` (where async I/O is permitted).
function bridgeBindingsToProcessEnv() {
  const hasHyperdrive = 'HYPERDRIVE' in (env || {});

  // Object.keys returns property NAMES only (no getter calls). Object.entries
  // would call the getter for every binding, including Hyperdrive, and trigger
  // the disallowed async I/O.
  for (const key of Object.keys(env || {})) {
    if (key === 'HYPERDRIVE') continue;
    // When Hyperdrive is bound it provides DATABASE_URL lazily on the first
    // request. Skip the raw secret so pg uses the Hyperdrive connection.
    if (hasHyperdrive && key === 'DATABASE_URL') continue;
    try {
      const value = env[key];
      if (typeof value !== 'string') continue;
      process.env[key] = value;
    } catch {
      // Some runtime-exposed keys are read-only; ignore them.
    }
  }
}

bridgeBindingsToProcessEnv();

// Load the application AFTER the bindings are in place (dynamic import so the
// configuration module always sees the Worker environment).
//
// NOTE: configuration is NOT validated here. Cloudflare evaluates a Worker's
// top-level code when uploading a new version - at which point secrets are not
// yet bound - so a global-scope throw would fail the deployment. Validation now
// runs lazily on the first request (see src/app.js) and still fails fast.
//
// The Worker `env` object is passed to createApp so the app can read the
// Hyperdrive connection string lazily inside a request handler.
const { createApp } = (await import('./app.js')).default ?? {};

const app = createApp({ env });
app.listen(PORT);

// ─── Scheduled cron handler ───────────────────────────────────────────────────
// Cloudflare Workers Cron Triggers call the `scheduled` export on the Worker
// default export. The trigger fires at the schedule declared in wrangler.jsonc.
//
// The sync service is imported dynamically so module-level code in the CJS
// dependency graph does not execute at upload time (same pattern as `createApp`).
//
// The cron runs as a background task: any errors are caught and logged so that
// a provider failure never blocks the Worker's normal request handling.

async function runScheduledSync(event) {
  try {
    // Ensure Hyperdrive is available before the sync writes to the database.
    if (!process.env.DATABASE_URL && env?.HYPERDRIVE?.connectionString) {
      process.env.DATABASE_URL = env.HYPERDRIVE.connectionString;
    }
    const { syncMandiPrices } = (await import('./services/mandiSyncService.js')).default
      ?? await import('./services/mandiSyncService.js');
    const result = await syncMandiPrices();
    console.log('[cron] Mandi sync complete', JSON.stringify({
      status:   result.status,
      fetched:  result.recordsFetched,
      inserted: result.recordsInserted,
      updated:  result.recordsUpdated,
      failed:   result.recordsFailed,
    }));
  } catch (err) {
    // Never let a cron error surface as an unhandled rejection.
    console.error('[cron] Mandi sync error:', err?.message || String(err));
  }
}

export default {
  ...httpServerHandler({ port: PORT }),
  async scheduled(event, _env, ctx) {
    ctx.waitUntil(runScheduledSync(event));
  },
};
