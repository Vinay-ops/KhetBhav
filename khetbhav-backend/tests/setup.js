// Jest global setup.
//
// Runs before each test file so the environment is fixed to the in-memory
// driver with local (dev) authentication - no PostgreSQL or Firebase required.
// The database is reset before every test for isolation.

process.env.NODE_ENV = 'test';
process.env.DATABASE_DRIVER = 'memory';
process.env.AUTH_MODE = 'dev';
process.env.ALLOW_DEV_AUTH = 'true';
process.env.DEV_AUTH_SECRET = 'khetbhav-test-secret';
process.env.LOG_LEVEL = 'error';
process.env.ENABLE_DEMO_SEED = 'true';

const { resetRepositories } = require('../src/repositories');
const devToken = require('../src/utils/devToken');
const config = require('../src/config/environment');

/** Bearer header for a stable local test user. */
global.authHeader = (uid = 'user-a', extra = {}) => ({
  Authorization: `Bearer ${devToken.sign(
    { sub: `dev-${uid}`, email: `${uid}@test.local`, name: uid, ...extra },
    config.auth.devSecret,
  )}`,
});

global.resetDb = () => resetRepositories();

beforeEach(() => {
  global.resetDb();
});
