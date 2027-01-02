from datetime import datetime, timezone
from pathlib import Path

import pytest
from bs4 import BeautifulSoup

from collectors.adapters.brimacombe import parse
from collectors.snow_report import ResortStatus

# Saved Dec 29, 2026: closed. "CONDITIONS FOR December 28, 2026". 21 trails, 3 parks and
# 6 lifts, every Day status Closed, Night Closed or N/A. No depth on the page.
FIXTURE = Path(__file__).parent / "fixtures" / "brimacombe_2026-12-29.html"
NOW = datetime(2026, 12, 29, 15, 0, tzinfo=timezone.utc)


def load():
    return FIXTURE.read_text(encoding="utf-8")


def set_status(html, table, row, column, text):
    """Set one Day/Night cell. table: 'Trail', 'Park' or 'Lift'; row counts from 0."""
    soup = BeautifulSoup(html, "html.parser")
    for t in soup.select("table"):
        headers = [th.get_text(" ", strip=True).lower() for th in t.select("thead th")]
        if table.lower() in headers:
            cells = t.select("tbody tr")[row].find_all("td")
            cells[headers.index(column.lower())].string = text
            return str(soup)
    raise AssertionError(f"no {table} table")


def test_parse_closed_page():
    report = parse(load(), NOW)

    assert report.status == ResortStatus.CLOSED
    assert (report.runs_open, report.runs_total) == (0, 21)   # parks not counted
    assert (report.lifts_open, report.lifts_total) == (0, 6)
    assert report.base_depth_cm is None      # Brimacombe doesn't report depth
    assert report.new_snow_24h_cm is None
    # "December 28, 2026" = midnight Toronto = 05:00 UTC
    assert report.reported_at == datetime(2026, 12, 28, 5, 0, tzinfo=timezone.utc)


def test_open_in_either_session_counts_once():
    html = load()
    html = set_status(html, "Trail", 0, "Day", "Open")
    html = set_status(html, "Trail", 0, "Night", "Open")     # same trail, both sessions
    html = set_status(html, "Trail", 1, "Night", "Open")     # night only
    html = set_status(html, "Lift", 0, "Day", "Open")
    report = parse(html, NOW)

    assert report.status == ResortStatus.OPEN
    assert report.runs_open == 2
    assert report.lifts_open == 1


def test_open_park_is_not_a_run():
    report = parse(set_status(load(), "Park", 0, "Day", "Open"), NOW)
    assert report.runs_open == 0
    assert report.status == ResortStatus.CLOSED


@pytest.mark.parametrize("text, opens", [
    ("Open", True), ("OPEN", True), ("Open - groomed", True),
    ("Opening at noon", False), ("Open Jan 9", False), ("On hold", False),
])
def test_status_words(text, opens):
    html = set_status(load(), "Lift", 0, "Day", "Open")  # with no lift running it's closed
    report = parse(set_status(html, "Trail", 3, "Day", text), NOW)
    assert report.runs_open == (1 if opens else 0)


def test_on_hold_with_nothing_open_is_unknown():
    assert parse(set_status(load(), "Trail", 3, "Day", "On hold"), NOW).status == ResortStatus.UNKNOWN


@pytest.mark.parametrize("text", ["", "TBD", "28/12/2026"])
def test_unreadable_date_is_none(text):
    html = load().replace("<p>December 28, 2026</p>", f"<p>{text}</p>")
    assert parse(html, NOW).reported_at is None


def test_missing_lift_table_raises():
    soup = BeautifulSoup(load(), "html.parser")
    for t in soup.select("table"):
        if "lift" in [th.get_text(strip=True).lower() for th in t.select("thead th")]:
            t.decompose()
    with pytest.raises(ValueError, match="Lift"):
        parse(str(soup), NOW)


def test_maintenance_page_raises():
    with pytest.raises(ValueError, match="layout"):
        parse("<html><body>maintenance</body></html>", NOW)
