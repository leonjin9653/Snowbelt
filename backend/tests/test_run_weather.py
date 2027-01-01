"""Tests for run_weather.run(), with the database and the Open-Meteo call replaced by fakes."""

from contextlib import nullcontext
from types import SimpleNamespace

import pytest

from collectors import run_weather

RESORTS = [(1, "first", 44.0, -79.0), (2, "second", 45.0, -80.0), (3, "third", 46.0, -81.0)]


@pytest.fixture
def fake_db(monkeypatch, fake_conn):
    calls = SimpleNamespace(runs=fake_conn.track([]), rows=fake_conn.track([]))

    def save_scrape_run(conn, resort_id, source, started, finished, status, error=None):
        calls.runs.append((resort_id, status))

    def save_rows(conn, rows, resort_id, fetched_at):
        calls.rows.extend((resort_id, row) for row in rows)

    monkeypatch.setattr(run_weather.db, "connect", lambda: nullcontext(fake_conn))
    monkeypatch.setattr(run_weather.db, "get_active_resorts", lambda conn: RESORTS)
    monkeypatch.setattr(run_weather.db, "save_scrape_run", save_scrape_run)
    monkeypatch.setattr(run_weather.db, "save_observations", save_rows)
    monkeypatch.setattr(run_weather.db, "save_forecasts", save_rows)
    monkeypatch.setattr(run_weather.weather, "fetch",
                        lambda latitude, longitude, past_hours, forecast_hours: {})
    hour = SimpleNamespace(is_forecast=False, temperature_c=-3.0)
    monkeypatch.setattr(run_weather.weather, "parse", lambda data, fetched_at: [hour])
    return calls


def test_run_returns_the_resorts_that_failed(fake_db, monkeypatch):
    def fetch(latitude, longitude, past_hours, forecast_hours):
        if latitude == 45.0:
            raise ConnectionError("timeout")
        return {}

    monkeypatch.setattr(run_weather.weather, "fetch", fetch)

    assert run_weather.run("observations") == ["second"]
    assert fake_db.runs == [(1, "success"), (2, "failed"), (3, "success")]


@pytest.mark.parametrize("hours", [
    [],
    [SimpleNamespace(is_forecast=False, temperature_c=None)],
    [SimpleNamespace(is_forecast=True, temperature_c=-3.0)],  # only hours the run doesn't keep
])
def test_an_answer_with_nothing_in_it_is_a_failure(fake_db, monkeypatch, hours):
    monkeypatch.setattr(run_weather.weather, "parse", lambda data, fetched_at: hours)
    assert run_weather.run("observations") == ["first", "second", "third"]
    assert fake_db.rows == []
    assert {status for _, status in fake_db.runs} == {"failed"}


def test_save_error_undoes_only_that_resort(fake_db, monkeypatch):
    def save_rows(conn, rows, resort_id, fetched_at):
        if resort_id == 2:
            raise ValueError("database hiccup")
        fake_db.rows.extend((resort_id, row) for row in rows)

    monkeypatch.setattr(run_weather.db, "save_observations", save_rows)

    assert run_weather.run("observations") == ["second"]
    # Resort 2's "success" row was rolled back with its rows; 1 and 3 are untouched
    assert fake_db.runs == [(1, "success"), (2, "failed"), (3, "success")]
    assert [resort_id for resort_id, _ in fake_db.rows] == [1, 3]


def test_failure_logging_error_does_not_stop_the_run(fake_db, monkeypatch):
    # If the database connection itself breaks, logging the failure fails too.
    # The run must still try every resort and report all failures.
    def save_scrape_run(conn, resort_id, source, started, finished, status, error=None):
        if status == "failed":
            raise ConnectionError("connection closed")
        fake_db.runs.append((resort_id, status))

    def fetch(latitude, longitude, past_hours, forecast_hours):
        if latitude in (44.0, 45.0):
            raise TimeoutError("open-meteo timeout")
        return {}

    monkeypatch.setattr(run_weather.db, "save_scrape_run", save_scrape_run)
    monkeypatch.setattr(run_weather.weather, "fetch", fetch)

    assert run_weather.run("observations") == ["first", "second"]
    assert fake_db.runs == [(3, "success")]


def test_observations_backfill_a_full_day():
    # GitHub's cron can skip hours; a short look-back leaves permanent gaps
    assert run_weather.MODES["observations"]["past_hours"] >= 24
