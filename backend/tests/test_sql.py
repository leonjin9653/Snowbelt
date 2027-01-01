"""The SQL itself, run on a real (temporary) Postgres. The other tests use fake queries.

Needs TEST_DATABASE_URL: GitHub's test run starts a Postgres and sets it. Without it
these tests are skipped. They load schema.sql, which DROPS EVERY TABLE, so they refuse
any database that isn't on this computer with "test" in its name.
"""

import os
from datetime import datetime, timedelta, timezone
from pathlib import Path

import psycopg
import pytest
from psycopg.conninfo import conninfo_to_dict
from psycopg.rows import dict_row

from app import queries
from app.history import season_start
from collectors import db
from collectors.weather import WeatherObservation

SQL_FILES = Path(__file__).parents[1] / "db"
URL = os.environ.get("TEST_DATABASE_URL")


def check_safe(url: str) -> None:
    parts = conninfo_to_dict(url)
    local = parts.get("host") in ("localhost", "127.0.0.1") and "hostaddr" not in parts
    if not local or "test" not in parts.get("dbname", ""):
        raise RuntimeError("TEST_DATABASE_URL must be a localhost database with 'test' in its name")


@pytest.mark.parametrize("url", [
    "postgresql://u:p@ep-cool-name.us-east-2.aws.neon.tech/neondb",
    "postgresql://u:p@ep-cool-name.us-east-2.aws.neon.tech/test",
    "postgresql://u:p@localhost/snowbelt",                       # Leon's own local database
    "postgresql://u:p@localhost/test?hostaddr=203.0.113.5",      # hostaddr wins over host
    "postgresql://u:p@localhost,ep-x.neon.tech/test",
    "dbname=test",
])
def test_refuses_any_other_database(url):
    with pytest.raises(RuntimeError, match="TEST_DATABASE_URL"):
        check_safe(url)


@pytest.fixture(scope="module")
def database():
    if not URL:
        if os.environ.get("CI"):
            pytest.fail("TEST_DATABASE_URL isn't set, so the SQL would go untested")
        pytest.skip("TEST_DATABASE_URL isn't set")
    check_safe(URL)
    with psycopg.connect(URL, autocommit=True, row_factory=dict_row) as conn:
        conn.execute("SET snowbelt.allow_reset = 'yes'")
        conn.execute((SQL_FILES / "schema.sql").read_text(encoding="utf-8"))
        conn.execute((SQL_FILES / "seed.sql").read_text(encoding="utf-8"))
        yield conn


@pytest.fixture
def conn(database):
    """Each test runs in a transaction that's undone at the end. NOW() stays at its start."""
    with database.transaction(force_rollback=True):
        yield database


@pytest.fixture
def now(conn):
    return conn.execute("SELECT NOW() AS now").fetchone()["now"]


@pytest.fixture
def hill(conn):
    return queries.resort_id(conn, "moonstone")


def report(conn, hill, scraped_at, status="open", reported_at=None, **numbers):
    run = conn.execute("""INSERT INTO scrape_runs (resort_id, source, started_at, status)
                          VALUES (%s, 'test', %s, 'success') RETURNING id""", (hill, scraped_at)).fetchone()["id"]
    values = {"base_depth_cm": None, "runs_open": None, "lifts_open": None} | numbers
    conn.execute("""INSERT INTO snow_reports (resort_id, scrape_run_id, scraped_at, reported_at, status,
                                              base_depth_cm, runs_open, lifts_open)
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s)""",
                 (hill, run, scraped_at, reported_at, status, *values.values()))


def weather(conn, hill, valid_at, *, snow=0.0, temp=-3.0, forecast_from=None):
    conn.execute("""INSERT INTO weather_observations (resort_id, fetched_at, valid_at, temperature_c,
                                                      precipitation_mm, snowfall_cm, wind_kmh, is_forecast)
                    VALUES (%s, %s, %s, %s, 0, %s, 10, %s)""",
                 (hill, forecast_from or valid_at, valid_at, temp, snow, forecast_from is not None))


def listed(conn, slug="moonstone"):
    return next(r for r in queries.list_resorts(conn) if r["slug"] == slug)


# ---------- The list and one resort ----------

def test_the_latest_report_wins_and_a_hill_without_one_stays(conn, hill, now):
    report(conn, hill, now - timedelta(hours=8), runs_open=5)
    report(conn, hill, now - timedelta(hours=2), runs_open=9)
    assert listed(conn)["runs_open"] == 9
    assert queries.get_resort(conn, "moonstone")["runs_open"] == 9
    assert listed(conn, "boler")["scraped_at"] is None
    assert len(queries.list_resorts(conn)) == 12


def test_an_inactive_hill_is_left_out(conn):
    conn.execute("UPDATE resorts SET active = false WHERE slug = 'boler'")
    assert "boler" not in [r["slug"] for r in queries.list_resorts(conn)]
    assert queries.get_resort(conn, "boler") is None
    assert queries.resort_id(conn, "boler") is None
    assert "boler" not in [r["slug"] for r in queries.resort_points(conn)]


def test_the_weather_now_is_never_a_forecast_or_a_future_hour(conn, hill, now):
    weather(conn, hill, now - timedelta(hours=1), temp=-5)
    weather(conn, hill, now + timedelta(hours=1), temp=4)
    weather(conn, hill, now - timedelta(minutes=30), temp=9, forecast_from=now - timedelta(hours=6))
    assert listed(conn)["temperature_c"] == -5


@pytest.mark.parametrize("hours, expected", [(24, 12.0), (20, 10.0), (19, None), (0, None)])
def test_24_hour_snowfall_needs_20_hours(conn, hill, now, hours, expected):
    for ago in range(24):
        weather(conn, hill, now - timedelta(hours=ago), snow=0.5 if ago < hours else None)
    weather(conn, hill, now - timedelta(hours=24), snow=100)  # just outside
    assert listed(conn)["snowfall_24h_cm"] == expected
    assert queries.get_resort(conn, "moonstone")["snowfall_24h_cm"] == expected


# ---------- The forecast ----------

def test_only_the_newest_forecast_run_is_used(conn, hill, now):
    for ahead in range(-1, 75):
        weather(conn, hill, now + timedelta(hours=ahead), snow=1, forecast_from=now - timedelta(hours=7))
        weather(conn, hill, now + timedelta(hours=ahead), snow=2, forecast_from=now - timedelta(hours=1))
    forecast = queries.get_forecast(conn, hill)
    assert len(forecast) == 72
    assert {h["snowfall_cm"] for h in forecast} == {2}
    assert [h["valid_at"] for h in forecast] == sorted(h["valid_at"] for h in forecast)


# ---------- The season history. Times are UTC; Toronto is 5 hours behind in winter. ----------

SINCE = season_start(datetime(2026, 12, 20, tzinfo=timezone.utc))


def utc(day, hour):
    return datetime(2026, 12, day, hour, tzinfo=timezone.utc)


def days(conn, hill):
    return {d["day"].day: d for d in queries.history_days(conn, hill, SINCE)}


def test_a_day_is_open_if_any_report_said_so(conn, hill):
    report(conn, hill, utc(10, 17), "open", runs_open=12, lifts_open=4, base_depth_cm=30)
    report(conn, hill, utc(11, 2), "closed", runs_open=0, lifts_open=0)  # 9 pm on the 10th
    report(conn, hill, utc(11, 17), "closed")
    report(conn, hill, utc(11, 21), "unknown")
    history = days(conn, hill)
    assert (history[10]["status"], history[10]["runs_open"], history[10]["base_depth_cm"]) == ("open", 12, 30)
    assert history[11]["status"] == "unknown"  # the day's last word


def test_a_report_its_hill_dated_days_ago_says_nothing_about_today(conn, hill):
    report(conn, hill, utc(10, 17), "open", reported_at=utc(8, 5))
    report(conn, hill, utc(11, 17), "open", reported_at=utc(10, 5))
    assert list(days(conn, hill)) == [11]


def test_midnight_snow_belongs_to_the_day_that_ended(conn, hill):
    weather(conn, hill, utc(11, 5), snow=3)  # midnight: fell between 11 pm and 12 am
    weather(conn, hill, utc(11, 6), snow=1)
    history = days(conn, hill)
    assert (history[10]["snowfall_cm"], history[11]["snowfall_cm"]) == (3, 1)
    assert history[10]["weather_hours"] == 1


def test_days_with_only_weather_or_only_a_report_both_show(conn, hill):
    weather(conn, hill, utc(10, 17), snow=None)
    report(conn, hill, utc(12, 17), "closed")
    history = days(conn, hill)
    assert list(history) == [10, 12]
    assert history[10]["snowfall_cm"] is None  # not measured, never 0
    assert history[12]["weather_hours"] == 0


# ---------- What the collectors write ----------

def observation(valid_at, **values):
    return WeatherObservation(**{"valid_at": valid_at, "temperature_c": None, "precipitation_mm": None,
                                 "snowfall_cm": None, "wind_kmh": None, "is_forecast": False} | values)


def test_a_missing_value_never_erases_a_saved_one(conn, hill, now):
    hour = now - timedelta(hours=1)
    db.save_observations(conn, [observation(hour, temperature_c=-4, snowfall_cm=2)], hill, hour)
    db.save_observations(conn, [observation(hour, temperature_c=-5, wind_kmh=8)], hill, now)
    [saved] = queries.recent_hours(conn, hill)
    assert (saved["temperature_c"], saved["snowfall_cm"], saved["wind_kmh"]) == (-5, 2, 8)
    assert queries.latest_runs(conn)["observations"] == now
