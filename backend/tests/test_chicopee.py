from datetime import datetime, timezone
from pathlib import Path

import pytest
from bs4 import BeautifulSoup

from collectors.adapters.chicopee import parse
from collectors.snow_report import ResortStatus

# Saved Dec 29, 2026. Chicopee hadn't updated its report since last season:
# "Date & Time: Apr 6, 2026, 2:04 p.m.", Closed, lifts 0 / 6, trails 0 / 14,
# Average Base 0cm, Natural Snow 0cm, and a note "We have closed for the 2025-2026 Winter Season".
FIXTURE = Path(__file__).parent / "fixtures" / "chicopee_2026-12-29.html"
NOW = datetime(2026, 12, 29, 15, 0, tzinfo=timezone.utc)


def load():
    return FIXTURE.read_text(encoding="utf-8")


def edit(**values):
    """The page with report lines changed, e.g. edit(sr_status="Open")."""
    soup = BeautifulSoup(load(), "html.parser")
    for key, value in values.items():
        line = soup.select_one(f".snow-report .{key.replace('_', '-')}")
        if value is None:
            line.decompose()
        else:
            line.select_one("span").string = value
    return str(soup)


def test_parse_last_seasons_report():
    report = parse(load(), NOW)

    assert report.status == ResortStatus.CLOSED
    assert (report.lifts_open, report.lifts_total) == (0, 6)
    assert (report.runs_open, report.runs_total) == (0, 14)
    assert report.base_depth_cm == 0
    assert report.new_snow_24h_cm == 0
    # The report's own (old) date is kept, so the map shows it as out of date.
    # Apr 6 is in daylight time: midnight Toronto = 04:00 UTC.
    assert report.reported_at == datetime(2026, 4, 6, 4, 0, tzinfo=timezone.utc)


def test_open_day():
    report = parse(edit(sr_status="Open", sr_date="Dec 30, 2026, 8:15 a.m.",
                        sr_lifts_open="4 / 6", sr_trails_open="9 / 14",
                        sr_average_base="45cm", sr_natural_snow="3cm"), NOW)

    assert report.status == ResortStatus.OPEN
    assert (report.lifts_open, report.lifts_total) == (4, 6)
    assert (report.runs_open, report.runs_total) == (9, 14)
    assert report.base_depth_cm == 45
    assert report.new_snow_24h_cm == 3
    assert report.reported_at == datetime(2026, 12, 30, 5, 0, tzinfo=timezone.utc)


def test_season_note_is_ignored():
    # Runs open beat any leftover note text
    report = parse(edit(sr_trails_open="3 / 14", sr_status="Open"), NOW)
    assert report.status == ResortStatus.OPEN


@pytest.mark.parametrize("text, status", [
    ("Closed", ResortStatus.CLOSED),
    ("Closed today", ResortStatus.CLOSED),
    ("Open", ResortStatus.OPEN),
    ("Open today", ResortStatus.OPEN),
    ("Opening soon", ResortStatus.UNKNOWN),
    ("Delayed opening", ResortStatus.UNKNOWN),
    ("", ResortStatus.UNKNOWN),
])
def test_status_text(text, status):
    assert parse(edit(sr_status=text), NOW).status == status


@pytest.mark.parametrize("text", ["", "N/A", "TBD", "2:04 p.m."])
def test_unreadable_date_is_none(text):
    assert parse(edit(sr_date=text), NOW).reported_at is None


@pytest.mark.parametrize("key", ["sr_average_base", "sr_natural_snow"])
@pytest.mark.parametrize("text", ["", "N/A", None])
def test_unreadable_snow_is_none(key, text):
    report = parse(edit(**{key: text}), NOW)
    field = "base_depth_cm" if key == "sr_average_base" else "new_snow_24h_cm"
    assert getattr(report, field) is None


@pytest.mark.parametrize("key", ["sr_lifts_open", "sr_trails_open"])
def test_missing_or_odd_count_raises(key):
    with pytest.raises(ValueError, match="layout"):
        parse(edit(**{key: None}), NOW)
    with pytest.raises(ValueError, match="layout"):
        parse(edit(**{key: "N/A"}), NOW)


def test_maintenance_page_raises():
    with pytest.raises(ValueError, match="layout"):
        parse("<html><body>maintenance</body></html>", NOW)
