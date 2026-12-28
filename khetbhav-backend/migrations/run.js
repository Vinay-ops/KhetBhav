// Migration runner.
//
// Applies every .sql file in this directory in filename order inside a
// transaction, recording applied files in `schema_migrations`. Safe to re-run:
// already-applied files are skipped.
//
// Usage:  npm run migrate      (reads DATABASE_URL / DATABASE_SSL from env)

require('dotenv').config();

const fs = require('fs');
const path = require('path');
const { Client } = require('pg');

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.error('DATABASE_URL is required to run migrations.');
    process.exit(1);
  }

  const ssl = process.env.DATABASE_SSL === 'false' ? false : { rejectUnauthorized: false };
  const client = new Client({ connectionString, ssl });
  await client.connect();

  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      filename   TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  const { rows } = await client.query('SELECT filename FROM schema_migrations');
  const applied = new Set(rows.map((row) => row.filename));

  const files = fs
    .readdirSync(__dirname)
    .filter((file) => file.endsWith('.sql'))
    .sort();

  let count = 0;
  for (const file of files) {
    if (applied.has(file)) {
      console.log(`- skip   ${file} (already applied)`);
      continue;
    }
    const sql = fs.readFileSync(path.join(__dirname, file), 'utf8');
    try {
      await client.query('BEGIN');
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations (filename) VALUES ($1)', [file]);
      await client.query('COMMIT');
      console.log(`+ applied ${file}`);
      count += 1;
    } catch (error) {
      await client.query('ROLLBACK');
      console.error(`! failed  ${file}: ${error.message}`);
      await client.end();
      process.exit(1);
    }
  }

  console.log(`Done. ${count} migration(s) applied.`);
  await client.end();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
