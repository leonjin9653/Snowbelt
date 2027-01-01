"""GET /route: the ORS directions client with a fake HTTP layer, and the endpoint with fake queries."""

import httpx
import pytest
from fastapi.testclient import TestClient

from app import driving_route, main
from app import ors as ors_client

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
    monkeypatch.setattr(ors_client.httpx, "post", fake.post)
    return fake


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setattr(main, "_resort_points", lambda: RESORTS)
    return TestClient(main.app)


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
    with pytest.raises(ors_client.Unavailable):
        driving_route.driving_route(43.65, -79.38, RESORTS[0])


@pytest.mark.parametrize("reply", [
    httpx.ConnectTimeout("slow"),
    FakeResponse({}, status=500),
    FakeResponse({"features": []}),
    FakeResponse({"features": [{"properties": {}, "geometry": {}}]}),
    FakeResponse({"features": [{"properties": {"summary": {"duration": None, "distance": None}},
                                "geometry": {"coordinates": [[-79.38, 43.65], [-79.67, 44.55]]}}]}),
])
def test_ors_problems_become_unavailable(ors, reply):
    ors.reply = reply
    with pytest.raises(ors_client.Unavailable):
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


# ---------- Edge cases (Dec 28 review) ----------

def test_a_trip_with_no_length_is_zero_not_an_error(ors):
    # ORS leaves out duration and distance when start and end snap to the same spot
    ors.reply = FakeResponse({"features": [{
        "properties": {"summary": {}},
        "geometry": {"coordinates": [[-79.67, 44.55], [-79.67, 44.55]]},
    }]})
    route = driving_route.driving_route(44.55, -79.67, RESORTS[0])
    assert route["minutes"] == 0 and route["km"] == 0


def test_the_site_url_is_answered_directly(client, ors):
    # Exactly how api.js writes it, including a whole-number latitude
    response = client.get("/route?lat=44&lng=-79.5&resort=horseshoe", follow_redirects=False)
    assert response.status_code == 200
    assert len(ors.calls) == 1


@pytest.mark.parametrize("query", [
    "lat=43.4712&lng=-80.5449&resort=horseshoe",       # not rounded
    "resort=horseshoe&lat=43.47&lng=-80.54",           # reordered
    "lat=43.47&lng=-80.54&resort=horseshoe&x=1",       # extra parameter (cache-buster)
    "lat=43.470&lng=-80.54&resort=horseshoe",          # same number, written differently
    "lat=+43.47&lng=-80.54&resort=horseshoe",
])
def test_other_spellings_redirect_without_spending_an_ors_call(client, ors, query):
    response = client.get(f"/route?{query}", follow_redirects=False)
    assert response.status_code == 308
    assert response.headers["location"] == "/route?lat=43.47&lng=-80.54&resort=horseshoe"
    assert response.headers["cache-control"] == "no-store"
    assert ors.calls == []


def test_a_redirect_lands_on_the_canonical_url_once(client, ors):
    response = client.get("/route?lat=43.4712&lng=-80.5449&resort=horseshoe&junk=9")
    assert response.status_code == 200
    assert len(response.history) == 1  # one hop, no loop
    assert len(ors.calls) == 1


@pytest.mark.parametrize("lat", ["nan", "inf", "-inf", "", "43,47", "1e400"])
def test_nonsense_coordinates_are_rejected(client, ors, lat):
    response = client.get(f"/route?lat={lat}&lng=-80.54&resort=horseshoe", follow_redirects=False)
    assert response.status_code == 422
    assert ors.calls == []


def test_a_huge_slug_is_rejected_before_any_lookup(client, ors):
    response = client.get(f"/route?lat=43.47&lng=-80.54&resort={'a' * 500}", follow_redirects=False)
    assert response.status_code == 422


def test_a_slug_that_needs_encoding_does_not_loop(client, ors):
    response = client.get("/route?lat=43.47&lng=-80.54&resort=a%20b%26c")
    assert response.status_code == 404
    assert len(response.history) <= 1


def test_simplify_keeps_both_ends_and_handles_tiny_and_repeated_lines():
    assert driving_route.simplify([]) == []
    assert driving_route.simplify([[1, 1]]) == [[1, 1]]
    same = [[-79.0, 44.0]] * 5
    assert driving_route.simplify(same) == [[-79.0, 44.0], [-79.0, 44.0]]
    zigzag = [[i * 0.01, (i % 2) * 0.01] for i in range(50)]
    kept = driving_route.simplify(zigzag)
    assert kept[0] == zigzag[0] and kept[-1] == zigzag[-1]
    assert len(kept) == 50  # every bend is bigger than the tolerance


def test_a_long_line_is_simplified_quickly():
    import time
    line = [[-80 + i * 1e-5, 43 + (i % 7) * 1e-6] for i in range(60_000)]  # bigger than any real route
    start = time.perf_counter()
    kept = driving_route.simplify(line)
    assert time.perf_counter() - start < 5
    assert len(kept) < 100
