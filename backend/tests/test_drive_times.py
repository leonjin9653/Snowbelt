"""Drive times: the ORS client with a fake HTTP layer, and the route with fake queries."""

import httpx
import pytest
from fastapi.testclient import TestClient

from app import drive_times, queries
from app.database import get_conn
from app.main import app

RESORTS = [
    {"slug": "horseshoe", "latitude": 44.55, "longitude": -79.67},
    {"slug": "moonstone", "latitude": 44.62, "longitude": -79.64},
]


class FakeResponse:
    def __init__(self, data, status=200):
        self._data, self.status_code = data, status

    def raise_for_status(self):
        if self.status_code >= 400:
            raise httpx.HTTPStatusError("boom", request=None, response=None)

    def json(self):
        return self._data


@pytest.fixture
def ors(monkeypatch):
    """Replace httpx.post; records the request and returns whatever .reply holds."""
    monkeypatch.setenv("ORS_API_KEY", "test-key")
    calls = []

    class Fake:
        reply = FakeResponse({"durations": [[3725.0, None]], "distances": [[98.46, None]]})

        def post(self, url, json, timeout, headers):
            calls.append({"url": url, "json": json, "timeout": timeout, "headers": headers})
            if isinstance(self.reply, Exception):
                raise self.reply
            return self.reply

    fake = Fake()
    fake.calls = calls
    monkeypatch.setattr(drive_times.httpx, "post", fake.post)
    return fake


# ---------- the ORS client ----------

def test_sends_one_matrix_request_with_lng_lat_order(ors):
    drive_times.drive_times(43.65, -79.38, RESORTS)

    [call] = ors.calls
    assert call["url"].endswith("/v2/matrix/driving-car")
    assert call["headers"] == {"Authorization": "test-key"}
    assert call["timeout"] == drive_times.TIMEOUT_S
    body = call["json"]
    assert body["locations"] == [[-79.38, 43.65], [-79.67, 44.55], [-79.64, 44.62]]
    assert body["sources"] == [0]
    assert body["destinations"] == [1, 2]
    assert body["units"] == "km"


def test_converts_seconds_to_minutes_and_keeps_no_route_as_none(ors):
    result = drive_times.drive_times(43.65, -79.38, RESORTS)

    assert result == {
        "horseshoe": {"minutes": 62, "km": 98.5},   # 3725 s = 62.08 min
        "moonstone": {"minutes": None, "km": None},  # ORS found no road route
    }


def test_missing_key_is_unavailable(ors, monkeypatch):
    monkeypatch.delenv("ORS_API_KEY")
    with pytest.raises(drive_times.DriveTimesUnavailable, match="ORS_API_KEY"):
        drive_times.drive_times(43.65, -79.38, RESORTS)
    assert ors.calls == []


@pytest.mark.parametrize("reply", [
    httpx.ConnectTimeout("slow"),
    FakeResponse({"error": "quota"}, status=429),
    FakeResponse({"unexpected": True}),
    FakeResponse({"durations": [[60.0]], "distances": [[1.0]]}),  # one result for two resorts
])
def test_ors_problems_become_unavailable(ors, reply):
    ors.reply = reply
    with pytest.raises(drive_times.DriveTimesUnavailable):
        drive_times.drive_times(43.65, -79.38, RESORTS)


def test_no_resorts_needs_no_request(ors):
    assert drive_times.drive_times(43.65, -79.38, []) == {}
    assert ors.calls == []


# ---------- the route ----------

@pytest.fixture
def client(monkeypatch):
    app.dependency_overrides[get_conn] = lambda: "fake-conn"
    monkeypatch.setattr(queries, "resort_points", lambda conn: RESORTS)
    yield TestClient(app)
    app.dependency_overrides.clear()


def test_route_rounds_the_location_before_using_it(client, ors):
    response = client.get("/drive-times", params={"lat": 43.65432, "lng": -79.38361})

    assert response.status_code == 200
    body = response.json()
    assert (body["latitude"], body["longitude"]) == (43.65, -79.38)
    assert ors.calls[0]["json"]["locations"][0] == [-79.38, 43.65]
    assert body["resorts"]["horseshoe"] == {"minutes": 62, "km": 98.5}


def test_route_is_cached_for_a_day_on_the_cdn(client, ors):
    response = client.get("/drive-times", params={"lat": 43.65, "lng": -79.38})
    assert response.headers["cache-control"] == "public, max-age=0, s-maxage=86400"


@pytest.mark.parametrize("params", [
    {"lat": 49.9, "lng": -79.38},     # far north of southern Ontario
    {"lat": 43.65, "lng": -122.4},    # San Francisco
    {"lat": 43.65},                   # missing lng
    {"lat": "here", "lng": -79.38},
])
def test_route_rejects_points_outside_the_box(client, ors, params):
    response = client.get("/drive-times", params=params)
    assert response.status_code == 422
    assert response.headers["cache-control"] == "no-store"
    assert ors.calls == []


def test_route_says_502_and_is_not_cached_when_ors_fails(client, ors):
    ors.reply = httpx.ConnectTimeout("slow")
    response = client.get("/drive-times", params={"lat": 43.65, "lng": -79.38})

    assert response.status_code == 502
    assert response.headers["cache-control"] == "no-store"
    assert "test-key" not in response.text


# ---------- Edge cases (Dec 28 review) ----------

@pytest.mark.parametrize("query", [
    "lat=43.4712&lng=-80.5449",
    "lng=-80.54&lat=43.47",
    "lat=43.47&lng=-80.54&cachebust=123",
])
def test_other_spellings_redirect_without_spending_an_ors_call(client, ors, query):
    response = client.get(f"/drive-times?{query}", follow_redirects=False)
    assert response.status_code == 308
    assert response.headers["location"] == "/drive-times?lat=43.47&lng=-80.54"
    assert response.headers["cache-control"] == "no-store"
    assert ors.calls == []


def test_the_site_url_is_answered_directly(client, ors):
    response = client.get("/drive-times?lat=43.47&lng=-80.54", follow_redirects=False)
    assert response.status_code == 200


@pytest.mark.parametrize("lat", ["nan", "inf", "-inf"])
def test_nonsense_coordinates_are_rejected(client, ors, lat):
    response = client.get(f"/drive-times?lat={lat}&lng=-80.54", follow_redirects=False)
    assert response.status_code == 422
