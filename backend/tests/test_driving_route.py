"""GET /route: the ORS directions client with a fake HTTP layer, and the endpoint with fake queries."""

import httpx
import pytest
from fastapi.testclient import TestClient

from app import driving_route, queries
from app.database import get_conn
from app.main import app

RESORTS = [{"slug": "horseshoe", "latitude": 44.55, "longitude": -79.67}]

# What ORS sends back, trimmed: GeoJSON, so coordinates are [longitude, latitude]
ORS_REPLY = {
    "features": [{
        "properties": {"summary": {"duration": 3725.0, "distance": 98.46}},
        "geometry": {"coordinates": [[-79.38, 43.65], [-79.40, 43.70], [-79.50, 44.00], [-79.67, 44.55]]},
    }]
}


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
        reply = FakeResponse(ORS_REPLY)

        def post(self, url, json, timeout, headers):
            calls.append({"url": url, "json": json, "headers": headers})
            if isinstance(self.reply, Exception):
                raise self.reply
            return self.reply

    fake = Fake()
    fake.calls = calls
    monkeypatch.setattr(driving_route.httpx, "post", fake.post)
    return fake


@pytest.fixture
def client(monkeypatch):
    app.dependency_overrides[get_conn] = lambda: "fake-conn"
    monkeypatch.setattr(queries, "resort_points", lambda conn: RESORTS)
    yield TestClient(app)
    app.dependency_overrides.clear()


def test_asks_ors_in_lng_lat_order_and_returns_lat_lng(ors):
    route = driving_route.driving_route(43.65, -79.38, RESORTS[0])
    assert ors.calls[0]["json"]["coordinates"] == [[-79.38, 43.65], [-79.67, 44.55]]
    # Lets ORS find a road when a pin sits on the slopes, away from any road
    assert ors.calls[0]["json"]["radiuses"] == [5000, 2000]
    assert route["minutes"] == 62
    assert route["km"] == 98.5
    assert route["line"][0] == [43.65, -79.38]
    assert route["line"][-1] == [44.55, -79.67]


def test_simplify_drops_points_on_a_straight_line_and_keeps_bends():
    straight = [[0, 0], [1, 0.00001], [2, 0], [3, 0]]
    assert driving_route.simplify(straight, 0.001) == [[0, 0], [3, 0]]
    bend = [[0, 0], [1, 1], [2, 0]]
    assert driving_route.simplify(bend, 0.001) == bend


def test_missing_key_is_unavailable(ors, monkeypatch):
    monkeypatch.delenv("ORS_API_KEY")
    with pytest.raises(driving_route.RouteUnavailable):
        driving_route.driving_route(43.65, -79.38, RESORTS[0])


@pytest.mark.parametrize("reply", [
    httpx.ConnectTimeout("slow"),
    FakeResponse({}, status=500),
    FakeResponse({"features": []}),
    FakeResponse({"features": [{"properties": {}, "geometry": {}}]}),
])
def test_ors_problems_become_unavailable(ors, reply):
    ors.reply = reply
    with pytest.raises(driving_route.RouteUnavailable):
        driving_route.driving_route(43.65, -79.38, RESORTS[0])


def test_endpoint_rounds_the_location_and_is_cached_for_a_day(client, ors):
    response = client.get("/route", params={"lat": 43.65432, "lng": -79.38361, "resort": "horseshoe"})
    assert response.status_code == 200
    body = response.json()
    assert (body["latitude"], body["longitude"], body["slug"]) == (43.65, -79.38, "horseshoe")
    assert ors.calls[0]["json"]["coordinates"][0] == [-79.38, 43.65]
    assert response.headers["cache-control"] == "public, max-age=0, s-maxage=86400"


def test_endpoint_404s_an_unknown_resort_without_asking_ors(client, ors):
    response = client.get("/route", params={"lat": 43.65, "lng": -79.38, "resort": "nowhere"})
    assert response.status_code == 404
    assert ors.calls == []


def test_endpoint_rejects_points_outside_the_box(client, ors):
    response = client.get("/route", params={"lat": 49.9, "lng": -79.38, "resort": "horseshoe"})
    assert response.status_code == 422
    assert ors.calls == []


def test_endpoint_says_502_and_is_not_cached_when_ors_fails(client, ors):
    ors.reply = httpx.ConnectTimeout("slow")
    response = client.get("/route", params={"lat": 43.65, "lng": -79.38, "resort": "horseshoe"})
    assert response.status_code == 502
    assert response.headers["cache-control"] == "no-store"
    assert "test-key" not in response.text
