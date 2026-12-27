-- snowbelt schema. THIS FILE DROPS EVERY TABLE: it is only for setting up an
-- empty LOCAL database. Change the live (Neon) schema with ALTER TABLE or
-- CREATE INDEX statements instead, then update this file to match.
--
-- Guard: it refuses to run on Neon at all, and refuses anywhere else unless
-- the same session first runs:
--     SET snowbelt.allow_reset = 'yes';
-- Everything runs in one transaction, so if the guard fails nothing is dropped,
-- in pgAdmin and in psql alike (psql keeps going after an error, but every later
-- statement fails inside the aborted transaction and COMMIT rolls it back).

BEGIN;

DO $$
BEGIN
    IF current_setting('neon.branch_id', true) IS NOT NULL THEN
        RAISE EXCEPTION 'Refusing to run schema.sql on Neon: it drops every table and the history cannot be recreated. Use ALTER TABLE / CREATE INDEX instead.';
    END IF;
    IF coalesce(current_setting('snowbelt.allow_reset', true), '') <> 'yes' THEN
        RAISE EXCEPTION 'schema.sql drops every table. To reset a LOCAL database, first run SET snowbelt.allow_reset = ''yes''; in the same session.';
    END IF;
END
$$;

DROP TABLE IF EXISTS weather_observations, snow_reports, scrape_runs, resorts CASCADE;

CREATE TABLE resorts (
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    slug          TEXT NOT NULL UNIQUE,
    name          TEXT NOT NULL,
    latitude      DOUBLE PRECISION NOT NULL,
    longitude     DOUBLE PRECISION NOT NULL,
    website_url   TEXT,
    report_url    TEXT,
    adapter_name  TEXT,
    pricing_url   TEXT,
    hours_text    TEXT,
    notes         TEXT,
    active        BOOLEAN NOT NULL DEFAULT TRUE
);


CREATE TABLE scrape_runs (
    id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    resort_id        BIGINT NOT NULL REFERENCES resorts(id),
    source           TEXT NOT NULL,
    started_at       TIMESTAMPTZ NOT NULL,
    finished_at      TIMESTAMPTZ,
    status           TEXT NOT NULL CHECK (status IN ('success', 'failed', 'suspicious')),
    error_message    TEXT,
    raw_payload_path TEXT
);

CREATE TABLE snow_reports (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    resort_id       BIGINT NOT NULL REFERENCES resorts(id),
    scrape_run_id   BIGINT NOT NULL REFERENCES scrape_runs(id),
    scraped_at      TIMESTAMPTZ NOT NULL,
    reported_at     TIMESTAMPTZ,
    status          TEXT NOT NULL CHECK (status IN ('open', 'closed', 'unknown')),
    base_depth_cm   INTEGER,
    new_snow_24h_cm INTEGER,
    new_snow_7d_cm  INTEGER,
    runs_open       INTEGER,
    runs_total      INTEGER,
    lifts_open      INTEGER,
    lifts_total     INTEGER
);

CREATE INDEX snow_reports_latest ON snow_reports (resort_id, scraped_at DESC);

CREATE TABLE weather_observations (
    id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    resort_id         BIGINT NOT NULL REFERENCES resorts(id),
    fetched_at        TIMESTAMPTZ NOT NULL,
    valid_at          TIMESTAMPTZ NOT NULL,
    temperature_c     REAL,
    precipitation_mm  REAL,
    snowfall_cm       REAL,
    wind_kmh          REAL,
    is_forecast       BOOLEAN NOT NULL
);

CREATE UNIQUE INDEX weather_obs_one_per_hour
    ON weather_observations (resort_id, valid_at)
    WHERE NOT is_forecast;

-- The API's forecast query finds each resort's newest forecast run (added Dec 27, 2026)
CREATE INDEX weather_forecast_latest
    ON weather_observations (resort_id, fetched_at DESC)
    WHERE is_forecast;

COMMIT;