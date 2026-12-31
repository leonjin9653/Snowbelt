import re
from datetime import datetime, timezone
from pathlib import Path

import pytest
from bs4 import BeautifulSoup

from collectors.adapters.dagmar import parse
from collectors.snow_report import ResortStatus

# Saved Dec 29, 2026 just after midnight: open, 4 of 6 lifts, 9 of 20 listed runs
# (2 of them terrain parks), "Snow Base: 40cm", "New Snow: 0cm"
FIXTURE = Path(__file__).parent / "fixtures" / "dagmar_2026-12-29.html"
NOW = datetime(2026, 12, 29, 15, 0, tzinfo=timezone.utc)


def load():
    return FIXTURE.read_text(encoding="utf-8")


def all_statuses(html, status):
    """Every lift and run status set to `status`."""
    return re.sub(r"<strong>(OPEN|CLOSED)</strong>", f"<strong>{status}</strong>", html)


def test_parse_open_page():
    report = parse(load(), NOW)

    assert report.status == ResortStatus.OPEN
    assert (report.lifts_open, report.lifts_total) == (4, 6)
    # 20 listed, minus 6 terrain parks (2 of the 9 open ones)
    assert (report.runs_open, report.runs_total) == (7, 14)
    assert report.base_depth_cm == 40
    assert report.new_snow_24h_cm == 0      # the page says "0cm", so 0 is real
    assert report.reported_at is None       # the page has no report date


def test_closed_day():
    report = parse(all_statuses(load(), "CLOSED"), NOW)
    assert report.status == ResortStatus.CLOSED
    assert (report.runs_open, report.lifts_open) == (0, 0)
    assert report.base_depth_cm == 40       # a depth posted while closed is saved (D26)


@pytest.mark.parametrize("status, opens", [
    ("OPEN", True), ("Open", True), ("OPEN - NIGHT ONLY", True),
    ("OPENS AT NOON", False), ("ON HOLD", False), ("CLOSED", False),
    ("OPEN SATURDAY", False), ("OPEN JAN 9", False),
])
def test_status_words(status, opens):
    report = parse(all_statuses(load(), status), NOW)
    assert report.runs_open == (14 if opens else 0)


@pytest.mark.parametrize("status", ["CLOSED FOR SEASON", "CLOSED - WEATHER"])
def test_closed_with_a_reason_is_closed(status):
    assert parse(all_statuses(load(), status), NOW).status == ResortStatus.CLOSED


def test_on_hold_everywhere_is_unknown_not_closed():
    assert parse(all_statuses(load(), "ON HOLD"), NOW).status == ResortStatus.UNKNOWN


@pytest.mark.parametrize("old, new", [
    ("<p>Snow Base: 40cm</p>", "<p>Snow Base: TBD</p>"),
    ("<p>Snow Base: 40cm</p>", "<p>Snow Base:</p>"),
    ("<p>Snow Base: 40cm</p>", ""),
])
def test_unreadable_base_is_none(old, new):
    assert parse(load().replace(old, new), NOW).base_depth_cm is None


def test_missing_conditions_box_still_counts_runs():
    soup = BeautifulSoup(load(), "html.parser")
    soup.select_one(".vc_message_box").decompose()
    report = parse(str(soup), NOW)
    assert report.base_depth_cm is None and report.new_snow_24h_cm is None
    assert report.runs_total == 14


def test_missing_runs_table_raises():
    soup = BeautifulSoup(load(), "html.parser")
    for table in soup.select("table"):
        if "RUNS" in table.get_text():
            table.decompose()
    with pytest.raises(ValueError, match="RUNS"):
        parse(str(soup), NOW)


def test_maintenance_page_raises():
    with pytest.raises(ValueError, match="layout"):
        parse("<html><body>maintenance</body></html>", NOW)
