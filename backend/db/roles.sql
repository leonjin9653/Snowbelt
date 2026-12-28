-- Database roles (S-02, Dec 27, 2026). Already applied on Neon; kept here so the
-- setup can be explained and recreated. Never put a real password in this file.
--
-- neondb_owner  : owns the tables. Used by the collectors (GitHub Actions secret
--                 DATABASE_URL), pgAdmin, and migrations.
-- snowbelt_api  : the API's login (Vercel secret DATABASE_URL). It can only read
--                 the three tables the API serves, nothing else.
-- snowbelt_backup : the daily backup's login (secret BACKUP_DATABASE_URL in the
--                 private repo leonjin9653/snowbelt-backups). Reads every table,
--                 changes nothing. Added Dec 27, 2026.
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

-- ---------------------------------------------------------------------------
-- snowbelt_backup: pg_dump needs to read every table and sequence, including
-- scrape_runs, so this role gets SELECT on all of them and nothing else.

CREATE ROLE snowbelt_backup LOGIN PASSWORD 'set-a-long-random-password';

GRANT CONNECT ON DATABASE neondb TO snowbelt_backup;
GRANT USAGE ON SCHEMA public TO snowbelt_backup;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO snowbelt_backup;
GRANT SELECT ON ALL SEQUENCES IN SCHEMA public TO snowbelt_backup;

-- Tables neondb_owner creates later are readable too, so a backup never quietly
-- leaves out a new table (the backup job also checks the four tables it expects).
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO snowbelt_backup;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON SEQUENCES TO snowbelt_backup;

ALTER ROLE snowbelt_backup SET default_transaction_read_only = on;
ALTER ROLE snowbelt_backup CONNECTION LIMIT 2;
