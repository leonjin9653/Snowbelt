"""GET /health/freshness (D21): the missed-run alert."""

from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient

from app import freshness as freshness_module
from app import queries
from app.database import get_conn
from app.freshness import FRESHNESS_LIMITS, freshness
from app.main import app

NOW = datetime(2026, 12, 29, 18, 0, tzinfo=timezone.utc)
JOBS = list(FRESHNESS_LIMITS)


def ages(**overrides):
    """Every job's newest row 10 minutes old, except the ones given (a timedelta or None)."""
    newest = {job: NOW - timedelta(minutes=10) for job in JOBS}
    for job, age in overrides.items():
        newest[job] = None if age is None else NOW - age
    return newest


# --- the plain function -------------------------------------------------------

def test_all_fresh():
    ok, checks = freshness(ages(), NOW)
    assert ok
    assert set(checks) == {"observations", "forecast", "snow_reports"}
    assert checks["observations"] == {
        "newest": (NOW - timedelta(minutes=10)).isoformat(),
        "age_minutes": 10, "limit_minutes": 180, "ok": True,
    }


@pytest.mark.parametrize("job", JOBS)
def test_exactly_at_the_limit_is_still_fresh(job):
    ok, checks = freshness(ages(**{job: FRESHNESS_LIMITS[job]}), NOW)
    assert ok and checks[job]["ok"]


@pytest.mark.parametrize("job", JOBS)
def test_a_minute_over_the_limit_is_stale(job):
    ok, checks = freshness(ages(**{job: FRESHNESS_LIMITS[job] + timedelta(minutes=1)}), NOW)
    assert not ok
    assert not checks[job]["ok"]
    assert [j for j in JOBS if not checks[j]["ok"]] == [job]  # only that job


@pytest.mark.parametrize("job", JOBS)
def test_a_job_that_never_ran_is_stale(job):
    ok, checks = freshness(ages(**{job: None}), NOW)
    assert not ok
    assert checks[job] == {"newest": None, "age_minutes": None,
                           "limit_minutes": checks[job]["limit_minutes"], "ok": False}


def test_limits_are_leons():
    assert FRESHNESS_LIMITS == {"observations": timedelta(hours=3),
                                "forecast": timedelta(hours=13),
                                "snow_reports": timedelta(hours=24)}


# --- the endpoint -------------------------------------------------------------

@pytest.fixture
def client(monkeypatch):
    # Pin "now" so ages are exact
    class FixedNow(datetime):
        @classmethod
        def now(cls, tz=None):
            return NOW
    monkeypatch.setattr("app.main.datetime", FixedNow)
    app.dependency_overrides[get_conn] = lambda: "fake-conn"
    yield TestClient(app)
    app.dependency_overrides.clear()


def test_fresh_gives_200_and_no_store(client, monkeypatch):
    monkeypatch.setattr(queries, "latest_runs", lambda conn: ages())
    response = client.get("/health/freshness")
    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    assert response.json()["status"] == "ok"


def test_stale_gives_503_naming_the_job(client, monkeypatch):
    monkeypatch.setattr(queries, "latest_runs",
                        lambda conn: ages(snow_reports=timedelta(hours=30)))
    response = client.get("/health/freshness")
    assert response.status_code == 503
    assert response.headers["cache-control"] == "no-store"
    body = response.json()
    assert body["status"] == "stale"
    assert body["checks"]["snow_reports"]["ok"] is False
    assert body["checks"]["snow_reports"]["age_minutes"] == 30 * 60
    assert body["checks"]["observations"]["ok"] is True


def test_empty_database_gives_503(client, monkeypatch):
    monkeypatch.setattr(queries, "latest_runs",
                        lambda conn: {job: None for job in JOBS})
    assert client.get("/health/freshness").status_code == 503


def test_database_error_gives_503(client, monkeypatch):
    def broken(conn):
        raise RuntimeError("server closed the connection")
    monkeypatch.setattr(queries, "latest_runs", broken)
    response = client.get("/health/freshness")
    assert response.status_code == 503
    assert response.json() == {"status": "error", "detail": "RuntimeError"}


def test_head_works(client, monkeypatch):
    monkeypatch.setattr(queries, "latest_runs", lambda conn: ages())
    assert client.head("/health/freshness").status_code == 200
    monkeypatch.setattr(queries, "latest_runs", lambda conn: ages(forecast=None))
    assert client.head("/health/freshness").status_code == 503


def test_the_query_names_match_the_limits():
    # The SQL's column names are the keys freshness() looks up
    for job in JOBS:
        assert f"AS {job}" in queries.FRESHNESS_SQL
    assert freshness_module.FRESHNESS_LIMITS is FRESHNESS_LIMITS
