import json
from datetime import datetime, timezone
from pathlib import Path

import httpx
import pytest

from collectors.adapters import blue_mountain
from collectors.adapters.blue_mountain import parse
from collectors.snow_report import ResortStatus

# Saved Dec 29, 2026, the MTNpowder feed's reply three days before opening day:
# 0/43 trails (1 of them a park), 0/11 lifts, every listed trail "Closed", base 0 cm,
# 3 cm in 24 h and 15 cm in 7 days, last updated 2026-12-29T16:28:07-0500. The feed
# still said OperatingStatus "Open". The reply holds no token (checked when saved).
FIXTURES = Path(__file__).parent / "fixtures"
FIXTURE = FIXTURES / "blue_mountain_2026-12-29.json"
NOW = datetime(2026, 12, 29, 22, 0, tzinfo=timezone.utc)
FAKE_TOKEN = "fake-token-for-tests-0123456789abcdefghijk"


def load():
    return json.loads(FIXTURE.read_text(encoding="utf-8"))


def text(feed):
    return json.dumps(feed)


def snow_report(feed):
    return feed["Resorts"][0]["SnowReport"]


def test_parse_the_closed_feed():
    report = parse(FIXTURE.read_text(encoding="utf-8"), NOW)

    assert report.status == ResortStatus.CLOSED
    assert (report.runs_open, report.runs_total) == (0, 42)  # the park is left out
    assert (report.lifts_open, report.lifts_total) == (0, 11)
    assert report.base_depth_cm == 0
    assert report.new_snow_24h_cm == 3
    assert report.new_snow_7d_cm == 15
    # Dec 29 midnight in Toronto is 05:00 UTC
    assert report.reported_at == datetime(2026, 12, 29, 5, 0, tzinfo=timezone.utc)


def test_open_trails_make_it_open_and_parks_are_left_out():
    feed = load()
    snow_report(feed).update(TotalOpenTrails=10, TotalOpenParkTrails=1, TotalOpenLifts=4)

    report = parse(text(feed), NOW)

    assert report.status == ResortStatus.OPEN
    assert (report.runs_open, report.runs_total) == (9, 42)
    assert (report.lifts_open, report.lifts_total) == (4, 11)


def test_missing_park_counts_count_as_no_parks():
    feed = load()
    for key in ("TotalOpenParkTrails", "TotalParkTrails"):
        del snow_report(feed)[key]

    assert parse(text(feed), NOW).runs_total == 43


def test_unreported_amounts_are_none_not_zero():
    feed = load()
    snow_report(feed)["BaseArea"]["BaseCm"] = "--"
    snow_report(feed)["AllMountain"]["Last24HoursCm"] = ""
    del snow_report(feed)["AllMountain"]["Last7DaysCm"]

    report = parse(text(feed), NOW)

    assert report.base_depth_cm is None
    assert report.new_snow_24h_cm is None
    assert report.new_snow_7d_cm is None


def test_a_trail_not_marked_closed_with_none_counted_is_unknown():
    feed = load()
    feed["Resorts"][0]["MountainAreas"][0]["Trails"][0]["StatusEnglish"] = "open"

    assert parse(text(feed), NOW).status == ResortStatus.UNKNOWN


def test_operating_status_alone_does_not_make_it_open():
    feed = load()
    assert feed["Resorts"][0]["OperatingStatus"] == "Open"

    assert parse(text(feed), NOW).status == ResortStatus.CLOSED


def test_a_bad_update_date_gives_no_report_date():
    feed = load()
    snow_report(feed)["LastUpdate"] = "--"

    assert parse(text(feed), NOW).reported_at is None


@pytest.mark.parametrize("key", ["TotalTrails", "TotalOpenTrails", "TotalLifts",
                                 "TotalOpenLifts"])
def test_a_missing_count_raises(key):
    feed = load()
    del snow_report(feed)[key]

    with pytest.raises(ValueError, match=key):
        parse(text(feed), NOW)


def test_a_count_given_as_text_raises():
    feed = load()
    snow_report(feed)["TotalTrails"] = "43"

    with pytest.raises(ValueError, match="TotalTrails"):
        parse(text(feed), NOW)


@pytest.mark.parametrize("body", [
    "<html>not json</html>",
    json.dumps({"Resorts": []}),
    json.dumps({"Resorts": [{"Name": "Blue"}]}),
    json.dumps({"Error": "unauthorized"}),
])
def test_an_unexpected_reply_raises(body):
    with pytest.raises(ValueError, match="layout may have changed"):
        parse(body, NOW)


# fetch(): httpx.get is replaced, so nothing reaches the internet


class FakeGet:
    """Answers the config request and the feed request with canned replies."""

    def __init__(self, config=None, feed_status=200, feed_body="{}", feed_error=None):
        self.config = {"bearerToken": FAKE_TOKEN, "resortIds": [3]} if config is None else config
        self.feed_status = feed_status
        self.feed_body = feed_body
        self.feed_error = feed_error
        self.feed_params = None

    def __call__(self, url, params=None, **kwargs):
        if url == blue_mountain.CONFIG_URL:
            return httpx.Response(200, json=self.config, request=httpx.Request("GET", url))
        self.feed_params = params
        request = httpx.Request("GET", url, params=params)
        if self.feed_error:
            raise self.feed_error("connection failed", request=request)
        return httpx.Response(self.feed_status, text=self.feed_body, request=request)


def test_fetch_sends_the_token_and_resort_ids_from_the_config(monkeypatch):
    fake = FakeGet(feed_body='{"Resorts": []}')
    monkeypatch.setattr(httpx, "get", fake)

    assert blue_mountain.fetch() == '{"Resorts": []}'
    assert fake.feed_params == [("bearer_token", FAKE_TOKEN), ("resortId[]", "3")]


def test_a_feed_http_error_never_shows_the_token(monkeypatch):
    monkeypatch.setattr(httpx, "get", FakeGet(feed_status=401))

    with pytest.raises(RuntimeError) as caught:
        blue_mountain.fetch()

    assert str(caught.value) == "HTTP 401 from the MTNpowder feed"
    assert caught.value.__cause__ is None and caught.value.__suppress_context__


def test_a_feed_connection_error_never_shows_the_token(monkeypatch):
    monkeypatch.setattr(httpx, "get", FakeGet(feed_error=httpx.ConnectTimeout))

    with pytest.raises(RuntimeError) as caught:
        blue_mountain.fetch()

    assert FAKE_TOKEN not in str(caught.value)
    assert "ConnectTimeout" in str(caught.value)


def test_a_reply_that_echoes_the_token_has_it_removed(monkeypatch):
    monkeypatch.setattr(httpx, "get", FakeGet(feed_body=f'{{"token": "{FAKE_TOKEN}"}}'))

    assert FAKE_TOKEN not in blue_mountain.fetch()


@pytest.mark.parametrize("config", [{}, {"bearerToken": "", "resortIds": [3]},
                                    {"bearerToken": FAKE_TOKEN, "resortIds": []}])
def test_a_config_without_token_or_ids_raises(monkeypatch, config):
    monkeypatch.setattr(httpx, "get", FakeGet(config=config))

    with pytest.raises(ValueError, match="feed config changed"):
        blue_mountain.fetch()


def test_no_fixture_holds_a_feed_token():
    for path in FIXTURES.iterdir():
        content = path.read_text(encoding="utf-8", errors="replace")
        assert "bearer_token" not in content and "bearerToken" not in content, path.name
