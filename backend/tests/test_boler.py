from datetime import datetime, timezone
from pathlib import Path

import pytest

from collectors.adapters.boler import parse
from collectors.snow_report import ResortStatus

# The trail map page, saved Dec 29, 2026: closed, "Trails Open - 0/15", "Lifts Open - 0/4",
# Base Depth "30 cm", New Snow empty. Every trail and lift says Closed.
FIXTURE = Path(__file__).parent / "fixtures" / "boler_2026-12-29.html"
NOW = datetime(2026, 12, 29, 15, 0, tzinfo=timezone.utc)

TRAIL_STATUS = 'font-size: 0.9em;">Closed</td>'
NEW_SNOW_EMPTY = 'New Snow</td><td style="width: 200px; font-size: 0.9em;"></td>'


def load():
    return FIXTURE.read_text(encoding="utf-8")


def test_parse_closed_page():
    report = parse(load(), NOW)

    assert report.status == ResortStatus.CLOSED
    assert (report.runs_open, report.runs_total) == (0, 15)
    assert (report.lifts_open, report.lifts_total) == (0, 4)
    assert report.base_depth_cm == 30        # posted while closed: saved as reported (D26)
    assert report.new_snow_24h_cm is None    # the cell is empty, so not 0
    assert report.reported_at is None


def test_open_day():
    html = (load()
            .replace("<strong>0/15</strong>", "<strong>9/15</strong>")
            .replace("<strong>0/4</strong>", "<strong>3/4</strong>")
            .replace(NEW_SNOW_EMPTY, NEW_SNOW_EMPTY.replace("></td>", ">4 cm</td>")))
    report = parse(html, NOW)

    assert report.status == ResortStatus.OPEN
    assert (report.runs_open, report.runs_total) == (9, 15)
    assert (report.lifts_open, report.lifts_total) == (3, 4)
    assert report.new_snow_24h_cm == 4


def test_runs_listed_open_before_opening_day_is_closed():
    # Jan 1, 2027: "Trails Open - 7/15", "Lifts Open - 0/4", and opening day is Jan 2
    html = (FIXTURE.parent / "boler_2027-01-01_before_opening.html").read_text(encoding="utf-8")
    report = parse(html, NOW)

    assert report.status == ResortStatus.CLOSED
    assert (report.runs_open, report.runs_total) == (None, 15)
    assert (report.lifts_open, report.lifts_total) == (0, 4)


def test_zero_open_but_a_trail_not_closed_is_unknown():
    html = load().replace(TRAIL_STATUS, 'font-size: 0.9em;">Grooming</td>', 1)
    assert parse(html, NOW).status == ResortStatus.UNKNOWN


def test_missing_snow_table_gives_none_not_an_error():
    html = load().replace('class="snowconditionTable"', 'class="somethingElse"')
    report = parse(html, NOW)
    assert report.base_depth_cm is None
    assert report.runs_total == 15


def test_missing_counts_raise():
    with pytest.raises(ValueError, match="Trails Open"):
        parse(load().replace("Trails Open", "Trails"), NOW)


def test_maintenance_page_raises():
    with pytest.raises(ValueError, match="layout"):
        parse("<html><body>maintenance</body></html>", NOW)
