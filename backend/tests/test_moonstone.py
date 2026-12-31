from datetime import datetime, timezone
from pathlib import Path

import pytest
from bs4 import BeautifulSoup

from collectors.adapters.moonstone import parse
from collectors.snow_report import ResortStatus

FIXTURE = Path(__file__).parent / "fixtures" / "moonstone.html"
DEC_21 = FIXTURE.parent / "moonstone_2026-12-21.html"
OPEN_DAY = FIXTURE.parent / "moonstone_2026-12-27_open.html"  # a real open day, from a scrape


def test_parse_real_open_day():
    report = parse(OPEN_DAY.read_text(encoding="utf-8"), datetime(2026, 12, 27, 17, 40, tzinfo=timezone.utc))

    assert report.status == ResortStatus.OPEN
    assert (report.runs_open, report.runs_total) == (21, 37)    # "21/37 Open Slopes"
    assert (report.lifts_open, report.lifts_total) == (8, 12)   # "8/12 Open Lifts"
    # The page gives a range, "Base Depth: 25-50cm". We keep the lower number, so we
    # never claim more snow than the resort promises.
    assert report.base_depth_cm == 25
    # "Natural Snow in Last 24 Hrs: no" has no amount, so it stays not reported
    assert report.new_snow_24h_cm is None


def _without(selector):
    """The Dec 21 page with every element matching `selector` removed."""
    soup = BeautifulSoup(DEC_21.read_text(encoding="utf-8"), "html.parser")
    matches = soup.select(selector)
    assert matches, f"fixture has no {selector}; the test itself is stale"
    for element in matches:
        element.decompose()
    return str(soup)


@pytest.mark.parametrize("selector", [
    'a[href="#open-slopes"]',
    'a[href="#open-lifts"]',
    "div#base",
    "table.hours",
    "table.hours tr.active",
])
def test_missing_layout_element_raises(selector):
    with pytest.raises(ValueError, match="layout may have changed"):
        parse(_without(selector), datetime.now(timezone.utc))


def test_count_heading_without_numbers_raises():
    html = DEC_21.read_text(encoding="utf-8").replace("0/37", "--", 1)
    with pytest.raises(ValueError, match="open-slopes"):
        parse(html, datetime.now(timezone.utc))


def test_unrelated_page_raises():
    with pytest.raises(ValueError, match="layout may have changed"):
        parse("<html><body><h1>We're upgrading our site</h1></body></html>",
              datetime.now(timezone.utc))


def test_parse_closed_page():
    html = FIXTURE.read_text(encoding="utf-8")
    report = parse(html, datetime.now(timezone.utc))

    assert report.status == ResortStatus.CLOSED
    assert report.runs_open == 0
    assert report.runs_total == 37
    assert report.lifts_open == 0
    assert report.lifts_total == 12
    assert report.base_depth_cm is None
    assert report.new_snow_24h_cm is None


def test_parse_december_page_with_zero_base():
    # Saved Dec 21, 2026: still closed, but now shows "Base Depth: 0"
    html = (FIXTURE.parent / "moonstone_2026-12-21.html").read_text(encoding="utf-8")
    report = parse(html, datetime.now(timezone.utc))

    assert report.status == ResortStatus.CLOSED
    assert report.base_depth_cm == 0
    assert (report.runs_open, report.runs_total) == (0, 37)
    assert (report.lifts_open, report.lifts_total) == (0, 12)


def _open_day(hours=None, lifts=None, base=None):
    html = OPEN_DAY.read_text(encoding="utf-8")
    if lifts:
        html = html.replace("8/12", lifts, 1)
    soup = BeautifulSoup(html, "html.parser")
    if hours:
        for row in soup.select("table.hours tr.active"):
            row.find_all("td")[-1].string = hours
    if base is not None:
        soup.select_one("div#base").string = f"Base Depth: {base}"
    return parse(str(soup), datetime(2026, 12, 27, 17, 40, tzinfo=timezone.utc))


def test_closed_today_beats_yesterdays_slope_list():
    report = _open_day(hours="Closed", lifts="0/12")
    assert report.status == ResortStatus.CLOSED
    assert report.runs_open is None      # 21 is left over, and 0 would be a guess


def test_closed_but_lifts_running_is_unknown():
    assert _open_day(hours="Closed").status == ResortStatus.UNKNOWN


@pytest.mark.parametrize("text, depth", [
    ("25-50cm", 25), ("30 cm", 30), ("0", 0), ("", None),
    ("Dec 30: 25-50cm", 25), ("10-20 inches", None), ("2 ft", None),
])
def test_base_depth_needs_its_unit(text, depth):
    assert _open_day(base=text).base_depth_cm == depth
