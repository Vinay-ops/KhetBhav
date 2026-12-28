-- Row Level Security.
--
-- Ownership is enforced in the Express service layer using the verified
-- Firebase identity. RLS is enabled here as defence in depth so that ANY direct
-- database access (e.g. a future client connecting with a non-bypass role) can
-- only read/write rows belonging to the current user.
--
-- The current user is supplied out-of-band via the session setting
--   SELECT set_config('app.current_user_id', '<uuid>', true);
-- and every policy compares against it. When the setting is absent the
-- comparison yields NULL, which denies access (fail-closed).
--
-- NOTE: the Supabase `service_role` (used by the Express backend) bypasses RLS
-- by design; application-level ownership checks remain the primary enforcement.

-- users -----------------------------------------------------------------------
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS users_owner ON users;
CREATE POLICY users_owner ON users
  USING (id = current_setting('app.current_user_id', true)::uuid)
  WITH CHECK (id = current_setting('app.current_user_id', true)::uuid);

-- user_preferences ------------------------------------------------------------
ALTER TABLE user_preferences ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS user_preferences_owner ON user_preferences;
CREATE POLICY user_preferences_owner ON user_preferences
  USING (user_id = current_setting('app.current_user_id', true)::uuid)
  WITH CHECK (user_id = current_setting('app.current_user_id', true)::uuid);

-- Generic user-owned tables ---------------------------------------------------
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'farms', 'crops', 'crop_seasons', 'expenses', 'sales', 'price_alerts', 'notifications'
  ]
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I;', tbl || '_owner', tbl);
    EXECUTE format(
      'CREATE POLICY %I ON %I USING (user_id = current_setting(''app.current_user_id'', true)::uuid) WITH CHECK (user_id = current_setting(''app.current_user_id'', true)::uuid);',
      tbl || '_owner', tbl
    );
  END LOOP;
END $$;

-- mandi_markets: shared reference data (readable by all, writes via API only) --
ALTER TABLE mandi_markets ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS mandi_markets_read ON mandi_markets;
CREATE POLICY mandi_markets_read ON mandi_markets FOR SELECT USING (true);

-- mandi_prices: shared price data (readable by all); writes restricted to the
-- user who recorded the row (ingested rows have recorded_by_user_id = NULL and
-- are therefore not writable by ordinary users).
ALTER TABLE mandi_prices ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS mandi_prices_read ON mandi_prices;
CREATE POLICY mandi_prices_read ON mandi_prices FOR SELECT USING (true);
DROP POLICY IF EXISTS mandi_prices_write ON mandi_prices;
CREATE POLICY mandi_prices_write ON mandi_prices
  USING (recorded_by_user_id = current_setting('app.current_user_id', true)::uuid)
  WITH CHECK (recorded_by_user_id = current_setting('app.current_user_id', true)::uuid);
