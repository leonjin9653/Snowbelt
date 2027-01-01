"""SQL behind the API. Each function takes an open connection and returns dict rows.

"Latest" always means newest scraped_at / valid_at, never reported_at: the
resort's own date can be NULL (and NULLs sort first with DESC) or stay the same
for days.

Each per-resort lookup is a LEFT JOIN LATERAL subquery. LATERAL lets the subquery
use the current resort's r.id, so Postgres runs it once per resort and can walk
an index straight to the newest row (LIMIT 1) instead of ranking every row in the
table. LEFT JOIN ... ON true keeps a resort that has no report or weather yet,
with NULLs in those columns.

The 24 h snowfall is SUM() without GROUP BY, so it always gives one row. COUNT(column)
skips NULLs, so it says how many hours have a reading. Under 20 of the 24, a total would
leave out too much: CASE without ELSE gives NULL ("not reported") instead, never 0.

Indexes these rely on (see db/schema.sql): snow_reports_latest,
weather_obs_one_per_hour (observations) and weather_forecast_latest (forecasts).
"""

# Lateral joins shared by the list and the detail query
_REPORT_AND_WEATHER = """
LEFT JOIN LATERAL (
    SELECT
        scraped_at, reported_at, status,
        base_depth_cm, new_snow_24h_cm, new_snow_7d_cm,
        runs_open, runs_total, lifts_open, lifts_total
    FROM snow_reports
    WHERE resort_id = r.id
    ORDER BY scraped_at DESC, id DESC
    LIMIT 1
) AS lr ON true
LEFT JOIN LATERAL (
    SELECT
        valid_at,
        temperature_c, precipitation_mm, snowfall_cm, wind_kmh
    FROM weather_observations
    WHERE resort_id = r.id
      AND is_forecast = false
      AND valid_at <= NOW()
    ORDER BY valid_at DESC
    LIMIT 1
) AS lo ON true
LEFT JOIN LATERAL (
    SELECT CASE WHEN COUNT(snowfall_cm) >= 20 THEN SUM(snowfall_cm) END AS snow_24h_cm
    FROM weather_observations
    WHERE resort_id = r.id
      AND is_forecast = false
      AND valid_at > NOW() - INTERVAL '24 hours'
      AND valid_at <= NOW()
) AS s24 ON true
"""

_REPORT_AND_WEATHER_COLUMNS = """
    lr.scraped_at, lr.reported_at, lr.status,
    lr.base_depth_cm, lr.new_snow_24h_cm, lr.new_snow_7d_cm,
    lr.runs_open, lr.runs_total, lr.lifts_open, lr.lifts_total,
    lo.valid_at AS weather_valid_at,
    lo.temperature_c, lo.precipitation_mm, lo.snowfall_cm, lo.wind_kmh,
    s24.snow_24h_cm AS snowfall_24h_cm"""

LIST_SQL = f"""
SELECT
    r.id, r.slug, r.name, r.latitude, r.longitude, r.website_url,{_REPORT_AND_WEATHER_COLUMNS}
FROM resorts AS r
{_REPORT_AND_WEATHER}
WHERE r.active
ORDER BY r.name
"""

# Same as LIST_SQL, plus the detail-only resort columns, for one slug
DETAIL_SQL = f"""
SELECT
    r.id, r.slug, r.name, r.latitude, r.longitude, r.website_url,
    r.report_url, r.pricing_url, r.hours_text, r.notes,{_REPORT_AND_WEATHER_COLUMNS}
FROM resorts AS r
{_REPORT_AND_WEATHER}
WHERE r.slug = %(slug)s
  AND r.active
"""

# All rows of one forecast run share a fetched_at. The subquery finds the newest
# run that still covers a future hour; the outer query returns that run's hours.
FORECAST_SQL = """
SELECT fetched_at, valid_at, temperature_c, precipitation_mm, snowfall_cm, wind_kmh
FROM weather_observations
WHERE is_forecast = true
  AND resort_id = %(resort_id)s
  AND valid_at > NOW()
  AND valid_at <= NOW() + INTERVAL '72 hours'
  AND fetched_at = (
      SELECT MAX(fetched_at)
      FROM weather_observations
      WHERE is_forecast = true
        AND resort_id = %(resort_id)s
        AND valid_at > NOW()
        AND valid_at <= NOW() + INTERVAL '72 hours'
  )
ORDER BY valid_at
"""


# Where every active resort is, for drive times. Ordered so the matrix call and
# its answer line up the same way every time.
RESORT_POINTS_SQL = """
SELECT slug, latitude, longitude
FROM resorts
WHERE active
ORDER BY slug
"""


def list_resorts(conn) -> list[dict]:
    return conn.execute(LIST_SQL).fetchall()


def get_resort(conn, slug: str) -> dict | None:
    return conn.execute(DETAIL_SQL, {"slug": slug}).fetchone()


def get_forecast(conn, resort_id: int) -> list[dict]:
    return conn.execute(FORECAST_SQL, {"resort_id": resort_id}).fetchall()


def resort_points(conn) -> list[dict]:
    return conn.execute(RESORT_POINTS_SQL).fetchall()


# When did each scheduled job last save something? (GET /health/freshness, D21)
# Each sub-SELECT returns one value, so the query returns one row. max() over zero
# rows gives NULL, which the endpoint treats as "never ran". The hourly weather job
# upserts, and the upsert rewrites fetched_at, so even a run that only refreshed
# existing hours moves max(fetched_at) forward.
FRESHNESS_SQL = """
SELECT
    (SELECT max(fetched_at) FROM weather_observations WHERE NOT is_forecast) AS observations,
    (SELECT max(fetched_at) FROM weather_observations WHERE is_forecast)     AS forecast,
    (SELECT max(scraped_at) FROM snow_reports)                               AS snow_reports
"""


def latest_runs(conn) -> dict:
    return conn.execute(FRESHNESS_SQL).fetchone()


RESORT_ID_SQL = """
SELECT id
FROM resorts
WHERE slug = %(slug)s
  AND active
"""

# One row per Toronto day of the season, from two summaries joined on the day.
#
# reports: GROUP BY day squeezes the day's 2 to 4 scrapes into one row.
#   - The hill counts as open if any scrape said open. The evening scrape can say
#     closed, or 0 lifts, after a normal day of skiing. Otherwise the last status wins:
#     array_agg(... ORDER BY newest first))[1] lists the values and takes the first.
#   - Runs and lifts are the most open at once that day; the base is the last one given.
#   - A report the resort dated 2 or more days earlier is left out: the site stopped
#     updating it, so it says nothing about this day (the map calls it out of date too).
# weather: an hour's snowfall fell during the hour before valid_at, so the midnight
#   reading belongs to the day that just ended. Hence the "- 1 hour".
#   SUM over only NULLs is NULL, never 0, and COUNT(snowfall_cm) skips NULLs.
# FULL JOIN keeps a day that has only a report, or only weather.
HISTORY_DAYS_SQL = """
WITH reports AS (
    SELECT
        (scraped_at AT TIME ZONE 'America/Toronto')::date AS day,
        CASE WHEN bool_or(status = 'open') THEN 'open'
             ELSE (array_agg(status ORDER BY scraped_at DESC, id DESC))[1]
        END AS status,
        (array_agg(base_depth_cm ORDER BY scraped_at DESC, id DESC)
            FILTER (WHERE base_depth_cm IS NOT NULL))[1] AS base_depth_cm,
        MAX(runs_open)   AS runs_open,
        MAX(runs_total)  AS runs_total,
        MAX(lifts_open)  AS lifts_open,
        MAX(lifts_total) AS lifts_total
    FROM snow_reports
    WHERE resort_id = %(resort_id)s
      AND scraped_at >= %(since)s
      AND (reported_at IS NULL
           OR (scraped_at AT TIME ZONE 'America/Toronto')::date
              - (reported_at AT TIME ZONE 'America/Toronto')::date < 2)
    GROUP BY day
),
weather AS (
    SELECT
        ((valid_at - INTERVAL '1 hour') AT TIME ZONE 'America/Toronto')::date AS day,
        SUM(snowfall_cm)   AS snowfall_cm,
        COUNT(snowfall_cm) AS weather_hours
    FROM weather_observations
    WHERE resort_id = %(resort_id)s
      AND is_forecast = false
      AND valid_at > %(since)s
      AND valid_at <= NOW()
    GROUP BY day
)
SELECT
    day, status, base_depth_cm, runs_open, runs_total, lifts_open, lifts_total,
    snowfall_cm, COALESCE(weather_hours, 0) AS weather_hours
FROM reports
FULL JOIN weather USING (day)
ORDER BY day
"""

# The hours behind the page's surface estimate: has it thawed and frozen lately?
RECENT_HOURS_SQL = """
SELECT valid_at, temperature_c, precipitation_mm, snowfall_cm, wind_kmh
FROM weather_observations
WHERE resort_id = %(resort_id)s
  AND is_forecast = false
  AND valid_at > NOW() - INTERVAL '48 hours'
  AND valid_at <= NOW()
ORDER BY valid_at
"""


def resort_id(conn, slug: str) -> int | None:
    row = conn.execute(RESORT_ID_SQL, {"slug": slug}).fetchone()
    return None if row is None else row["id"]


def history_days(conn, resort_id: int, since) -> list[dict]:
    return conn.execute(HISTORY_DAYS_SQL, {"resort_id": resort_id, "since": since}).fetchall()


def recent_hours(conn, resort_id: int) -> list[dict]:
    return conn.execute(RECENT_HOURS_SQL, {"resort_id": resort_id}).fetchall()
