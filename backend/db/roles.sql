-- Database roles (S-02, Dec 27, 2026). Already applied on Neon; kept here so the
-- setup can be explained and recreated. Never put a real password in this file.
--
-- neondb_owner  : owns the tables. Used by the collectors (GitHub Actions secret
--                 DATABASE_URL), pgAdmin, and migrations.
-- snowbelt_api  : the API's login (Vercel secret DATABASE_URL). It can only read
--                 the three tables the API serves, nothing else.
--
-- To rotate the API password: run the ALTER ROLE ... PASSWORD line with a new
-- random password as neondb_owner, then update DATABASE_URL in Vercel and redeploy.

CREATE ROLE snowbelt_api LOGIN PASSWORD 'set-a-long-random-password';

GRANT CONNECT ON DATABASE neondb TO snowbelt_api;
GRANT USAGE ON SCHEMA public TO snowbelt_api;

-- Read access to exactly what the API serves. Not scrape_runs (internal error
-- messages and payload paths). A new table the API needs must be granted here too.
GRANT SELECT ON resorts, snow_reports, weather_observations TO snowbelt_api;

-- Second lock: every transaction starts read-only. The GRANTs above are the real
-- protection (a session could switch itself to read-write, but still has no
-- INSERT/UPDATE/DELETE rights).
ALTER ROLE snowbelt_api SET default_transaction_read_only = on;

-- Abuse limits: no query may run longer than 5 s, and Vercel can hold at most
-- 10 connections.
ALTER ROLE snowbelt_api SET statement_timeout = '5s';
ALTER ROLE snowbelt_api CONNECTION LIMIT 10;
