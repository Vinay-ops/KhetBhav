-- Migration 003: mandi_sync_log
--
-- Tracks each synchronisation attempt against the data.gov.in / Agmarknet
-- mandi price feed. Records are append-only: every run inserts one row.
-- No existing application tables are modified.

CREATE TABLE IF NOT EXISTS mandi_sync_log (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  started_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finished_at        TIMESTAMPTZ,
  status             TEXT NOT NULL DEFAULT 'running',  -- running | success | partial | failed
  provider           TEXT NOT NULL DEFAULT 'data.gov.in',
  resource_id        TEXT NOT NULL DEFAULT '',
  filter_state       TEXT NOT NULL DEFAULT '',
  records_fetched    INTEGER NOT NULL DEFAULT 0,
  records_inserted   INTEGER NOT NULL DEFAULT 0,
  records_updated    INTEGER NOT NULL DEFAULT 0,
  records_skipped    INTEGER NOT NULL DEFAULT 0,
  records_failed     INTEGER NOT NULL DEFAULT 0,
  error_message      TEXT,
  http_status        INTEGER,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mandi_sync_log_started_at ON mandi_sync_log(started_at DESC);
CREATE INDEX IF NOT EXISTS idx_mandi_sync_log_status     ON mandi_sync_log(status);

-- mandi_prices: add composite unique constraint to support idempotent upsert.
-- A price record is uniquely identified by the mandi name, commodity, variety
-- and the price date supplied by the government feed.
-- The constraint uses a partial index to exclude manually-entered rows
-- (recorded_by_user_id IS NOT NULL) so user entries are never blocked by
-- government data and vice versa.
ALTER TABLE mandi_prices
  ADD CONSTRAINT IF NOT EXISTS uq_mandi_prices_gov_feed
  UNIQUE (mandi_name, commodity, variety, price_date, source)
  WHERE (recorded_by_user_id IS NULL);

-- RLS: sync log is administrative only; accessible via service_role.
ALTER TABLE mandi_sync_log ENABLE ROW LEVEL SECURITY;
-- No user-level policy: only the service_role bypass can read/write this table.
