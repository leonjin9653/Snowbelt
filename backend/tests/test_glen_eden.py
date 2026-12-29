from datetime import datetime, timezone
from pathlib import Path

import pytest
from bs4 import BeautifulSoup

from collectors.adapters.glen_eden import parse
from collectors.snow_report import ResortStatus

# Saved Dec 29, 2026: closed after rain, everything marked Closed, base 0cm, new snow "No"
FIXTURE = Path(__file__).parent / "fixtures" / "glen_eden_2026-12-29.html"
NOW = datetime(2026, 12, 29, 15, 0, tzinfo=timezone.utc)


def load():
    return FIXTURE.read_text(encoding="utf-8")


def edit(html, *, open_text=None, base=None, new_snow=None, open_items=0):
    """The page with the header box changed, as it might look on another day.

    open_items: how many items in the box lose their 'closed' marking (runs first).
    """
    soup = BeautifulSoup(html, "html.parser")
    if open_text is not None:
        soup.select_one(".site-status .toggle .value").string = open_text
    box = soup.select_one("#header-lifts-runs")
    for row in box.select(".conditions"):
        label = row.select_one(".label").get_text(strip=True).lower()
        if label == "base depth" and base is not None:
            row.select_one(".value").string = base
        if label.startswith("new snow") and new_snow is not None:
            row.select_one(".value").string = new_snow
    for item in box.select(".lift-run")[:open_items]:
        item["class"] = ["lift-run"]
        item.select_one(".lift-run__meta-status").string = "Open"
    return str(soup)


def test_parse_closed_page():
    report = parse(load(), NOW)

    assert report.status == ResortStatus.CLOSED
    assert (report.runs_open, report.runs_total) == (0, 17)
    assert (report.lifts_open, report.lifts_total) == (0, 6)
    assert report.base_depth_cm == 0          # the page says "0cm": saved as reported
    assert report.new_snow_24h_cm is None     # "No" says whether, not how much
    assert report.reported_at is None         # the box's date is the page build time


def test_open_day():
    html = edit(load(), open_text="3 lifts / 9 runs", base="35cm", new_snow="2cm", open_items=9)
    report = parse(html, NOW)

    assert report.status == ResortStatus.OPEN
    assert (report.runs_open, report.runs_total) == (9, 17)
    assert (report.lifts_open, report.lifts_total) == (3, 6)
    assert report.base_depth_cm == 35
    assert report.new_snow_24h_cm == 2


def test_open_count_comes_from_the_resort_not_from_item_markings():
    # Open items have no marking of their own, so the resort's own count is used
    report = parse(edit(load(), open_text="1 lifts / 2 runs", open_items=0), NOW)
    assert (report.runs_open, report.lifts_open) == (2, 1)
    assert report.status == ResortStatus.OPEN


@pytest.mark.parametrize("value", ["Yes", "No", "Closed", "", "—"])
def test_new_snow_without_cm_is_none_not_zero(value):
    assert parse(edit(load(), new_snow=value), NOW).new_snow_24h_cm is None


@pytest.mark.parametrize("value", ["", "Closed", "TBD"])
def test_unreadable_base_is_none(value):
    assert parse(edit(load(), base=value), NOW).base_depth_cm is None


def test_zero_open_but_a_run_not_marked_closed_is_unknown():
    report = parse(edit(load(), open_items=1), NOW)
    assert report.runs_open == 0
    assert report.status == ResortStatus.UNKNOWN


def test_missing_box_raises():
    with pytest.raises(ValueError, match="layout"):
        parse("<html><body>maintenance</body></html>", NOW)


def test_missing_open_counts_raises():
    with pytest.raises(ValueError, match="layout"):
        parse(edit(load(), open_text="Closed today"), NOW)


def test_missing_lifts_list_raises():
    soup = BeautifulSoup(load(), "html.parser")
    for header in soup.select("#header-lifts-runs .type-header"):
        if header.get_text(strip=True) == "Lifts":
            header.find_parent(class_="lifts-runs-listing").decompose()
    with pytest.raises(ValueError, match="Lifts"):
        parse(str(soup), NOW)
