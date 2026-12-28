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
// Runtime configuration (DATABASE_URL, Firebase Admin credentials, ...) is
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
function bridgeBindingsToProcessEnv() {
  try {
    for (const [key, value] of Object.entries(env || {})) {
      if (typeof value === 'string' && process.env[key] === undefined) {
        process.env[key] = value;
      }
    }
  } catch {
    // A binding that is not enumerable/string cannot be bridged; ignore it.
  }
}

bridgeBindingsToProcessEnv();

// Load the application AFTER the bindings are in place (dynamic import so the
// configuration module always sees the Worker environment).
const { createApp } = (await import('./app.js')).default ?? {};
const config = (await import('./config/environment.js')).default;

// Fail fast on unsafe production configuration (same rules as src/server.js).
config.validate();

const app = createApp();
app.listen(PORT);

export default httpServerHandler({ port: PORT });
