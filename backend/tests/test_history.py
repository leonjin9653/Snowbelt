"""The season history endpoint: real route, fake database."""

from datetime import date, datetime, timezone

import pytest
from fastapi.testclient import TestClient

from app import queries
from app.database import get_conn
from app.history import season_start
from app.main import app

DAY = {"day": date(2026, 12, 27), "status": "open", "base_depth_cm": 25,
       "runs_open": 21, "runs_total": 37, "lifts_open": 8, "lifts_total": 8,
       "snowfall_cm": 1.3299999, "weather_hours": 24}
HOUR = {"valid_at": datetime(2026, 12, 27, 17, tzinfo=timezone.utc), "temperature_c": -3.0,
        "precipitation_mm": 0.0, "snowfall_cm": 0.0, "wind_kmh": 12.0}


@pytest.fixture
def client(monkeypatch):
    app.dependency_overrides[get_conn] = lambda: "fake-conn"
    monkeypatch.setattr(queries, "resort_id", lambda conn, slug: 1)
    monkeypatch.setattr(queries, "history_days", lambda conn, resort_id, since: [DAY])
    monkeypatch.setattr(queries, "recent_hours", lambda conn, resort_id: [HOUR])
    yield TestClient(app)
    app.dependency_overrides.clear()


def test_a_day_and_the_recent_hours(client):
    body = client.get("/resorts/moonstone/history").json()

    assert body["slug"] == "moonstone"
    assert body["days"] == [{
        "date": "2026-12-27", "status": "open", "base_depth_cm": 25,
        "runs_open": 21, "runs_total": 37, "lifts_open": 8, "lifts_total": 8,
        "snowfall_cm": 1.33, "partial": False}]
    assert body["recent_hours"][0]["temperature_c"] == -3.0


@pytest.mark.parametrize("hours, partial", [(24, False), (23, False), (22, True), (0, True)])
def test_a_day_with_missing_hours_is_partial(client, monkeypatch, hours, partial):
    # 23 is a full day when the clocks go forward
    monkeypatch.setattr(queries, "history_days",
                        lambda conn, resort_id, since: [DAY | {"weather_hours": hours}])

    assert client.get("/resorts/moonstone/history").json()["days"][0]["partial"] is partial


def test_missing_numbers_stay_null(client, monkeypatch):
    empty = {key: None for key in DAY} | {"day": DAY["day"], "weather_hours": 0}
    monkeypatch.setattr(queries, "history_days", lambda conn, resort_id, since: [empty])

    day = client.get("/resorts/moonstone/history").json()["days"][0]

    assert day["status"] is None
    assert day["snowfall_cm"] is None  # not measured, never 0


@pytest.mark.parametrize("slug", ["horseshoe", "blue-mountain"])
def test_a_hill_on_hold_gives_its_weather_but_no_reports(client, slug):
    # No permission to publish these yet (D10, D27)
    day = client.get(f"/resorts/{slug}/history").json()["days"][0]

    assert day == {"date": "2026-12-27", "snowfall_cm": 1.33, "partial": False,
                   "status": None, "base_depth_cm": None, "runs_open": None,
                   "runs_total": None, "lifts_open": None, "lifts_total": None}


def test_unknown_slug_is_404_and_not_cached(client, monkeypatch):
    monkeypatch.setattr(queries, "resort_id", lambda conn, slug: None)

    response = client.get("/resorts/nope/history")

    assert response.status_code == 404
    assert response.headers["cache-control"] == "no-store"


def test_history_is_cached_like_the_other_resort_answers(client):
    assert "s-maxage=300" in client.get("/resorts/moonstone/history").headers["cache-control"]


@pytest.mark.parametrize("now, year", [
    (datetime(2026, 12, 30, tzinfo=timezone.utc), 2026),
    (datetime(2027, 3, 1, tzinfo=timezone.utc), 2026),     # same season, new year
    (datetime(2027, 8, 1, 3, tzinfo=timezone.utc), 2026),  # still July 31 in Toronto
    (datetime(2027, 8, 1, 5, tzinfo=timezone.utc), 2027),
])
def test_the_season_starts_on_the_last_august_first(now, year):
    assert season_start(now) == datetime(year, 8, 1, 4, tzinfo=timezone.utc)
