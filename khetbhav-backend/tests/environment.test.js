const config = require('../src/config/environment');

describe('database environment configuration', () => {
  const originalDatabaseUrl = process.env.DATABASE_URL;

  afterEach(() => {
    if (originalDatabaseUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = originalDatabaseUrl;
    }
  });

  test('reads DATABASE_URL at access time for lazy Worker initialization', () => {
    process.env.DATABASE_URL = 'postgres://worker-runtime/database';

    expect(config.database.url).toBe('postgres://worker-runtime/database');
  });
});
