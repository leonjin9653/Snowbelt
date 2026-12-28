"""fetch() retries timeouts, 429s and server errors. No real network: httpx.get is faked."""
import httpx
import pytest

from collectors import weather

REQUEST = httpx.Request("GET", weather.OPEN_METEO_URL)


def reply(status, headers=None):
    return httpx.Response(status, json={"hourly": {}}, headers=headers, request=REQUEST)


@pytest.fixture
def waits(monkeypatch):
    """Records each wait instead of sleeping."""
    recorded = []
    monkeypatch.setattr(weather, "sleep", recorded.append)
    return recorded


def fake_get(monkeypatch, outcomes):
    """Each call to httpx.get returns (or raises) the next outcome."""
    calls = iter(outcomes)

    def get(*args, **kwargs):
        outcome = next(calls)
        if isinstance(outcome, Exception):
            raise outcome
        return outcome

    monkeypatch.setattr(weather.httpx, "get", get)


def test_a_timeout_then_success_returns_the_data(monkeypatch, waits):
    fake_get(monkeypatch, [httpx.ConnectTimeout("slow"), reply(200)])
    assert weather.fetch(44.0, -79.0, 24, 0) == {"hourly": {}}
    assert waits == [10]


def test_a_429_honours_retry_after(monkeypatch, waits):
    fake_get(monkeypatch, [reply(429, {"Retry-After": "5"}), reply(200)])
    weather.fetch(44.0, -79.0, 24, 0)
    assert waits == [5]


def test_retry_after_is_capped(monkeypatch, waits):
    fake_get(monkeypatch, [reply(503, {"Retry-After": "3600"}), reply(200)])
    weather.fetch(44.0, -79.0, 24, 0)
    assert waits == [60]


def test_gives_up_after_three_timeouts(monkeypatch, waits):
    fake_get(monkeypatch, [httpx.ReadTimeout("slow")] * 3)
    with pytest.raises(httpx.ReadTimeout):
        weather.fetch(44.0, -79.0, 24, 0)
    assert waits == [10, 30]


def test_gives_up_after_three_429s(monkeypatch, waits):
    fake_get(monkeypatch, [reply(429)] * 3)
    with pytest.raises(httpx.HTTPStatusError):
        weather.fetch(44.0, -79.0, 24, 0)
    assert waits == [10, 30]


def test_a_400_is_not_retried(monkeypatch, waits):
    fake_get(monkeypatch, [reply(400)])
    with pytest.raises(httpx.HTTPStatusError):
        weather.fetch(44.0, -79.0, 24, 0)
    assert waits == []
