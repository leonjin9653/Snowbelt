from datetime import datetime, timezone
from pathlib import Path

import pytest
from bs4 import BeautifulSoup

from collectors.adapters.snow_valley import parse
from collectors.snow_report import ResortStatus

FIXTURE = Path(__file__).parent / "fixtures" / "snow_valley_print.html"  # saved Dec 21, 2026 (closed)
OPEN_DAY = FIXTURE.parent / "snow_valley_2026-12-30_open.html"  # from a scrape
NOW = datetime(2026, 12, 21, 22, 0, tzinfo=timezone.utc)


def load():
    return FIXTURE.read_text(encoding="utf-8")


def test_parse_closed_page():
    report = parse(load(), NOW)

    assert report.status == ResortStatus.CLOSED
    assert report.runs_open == 0
    assert report.runs_total == 21
    assert report.lifts_open == 0
    assert report.lifts_total == 8
    assert report.base_depth_cm == 0        # the page says "0cm"
    assert report.new_snow_24h_cm == 0
    # "December 11, 2026" = midnight Toronto = 05:00 UTC
    assert report.reported_at == datetime(2026, 12, 11, 5, 0, tzinfo=timezone.utc)


def test_parse_real_open_day():
    # Operating Day 3. The headings still say "0/21 open" and "0/8 open"
    report = parse(OPEN_DAY.read_text(encoding="utf-8"),
                   datetime(2026, 12, 30, 22, 0, tzinfo=timezone.utc))

    assert report.status == ResortStatus.OPEN
    assert (report.runs_open, report.runs_total) == (3, 21)     # family, front, alc 1
    assert (report.lifts_open, report.lifts_total) == (2, 8)    # wide load, snowflake express
    assert report.base_depth_cm == 20
    assert report.new_snow_24h_cm == 0
    assert report.reported_at == datetime(2026, 12, 30, 5, 0, tzinfo=timezone.utc)


def edit_row(name, day=None, night=None):
    """The open-day page with one run's or lift's icons changed ('' removes the text)."""
    soup = BeautifulSoup(OPEN_DAY.read_text(encoding="utf-8"), "html.parser")
    row = next(r for r in soup.select("div.run-row")
               if r.select_one(".run-name").get_text(strip=True) == name)
    icons = row.select("img")[-2:]
    for icon, alt in zip(icons, (day, night)):
        if alt is not None:
            icon["alt"] = alt
    return parse(str(soup), NOW)


def test_night_only_counts_as_open():
    assert edit_row("racer", night="Open Night").runs_open == 4


def test_tubing_is_not_a_lift():
    report = edit_row("summit zone", day="Open", night="Open")
    assert (report.lifts_open, report.lifts_total) == (2, 8)


def test_row_without_an_icon_raises():
    with pytest.raises(ValueError, match="layout"):
        edit_row("racer", day="", night="")


def test_a_missing_row_raises():
    soup = BeautifulSoup(OPEN_DAY.read_text(encoding="utf-8"), "html.parser")
    soup.select_one("div.run-row").decompose()
    with pytest.raises(ValueError, match="found 20 runs"):
        parse(str(soup), NOW)


def test_missing_table_raises():
    with pytest.raises(ValueError, match="layout"):
        parse("<html><body>maintenance</body></html>", NOW)


def _with_skiing_status(text):
    """The fixture with the 'Skiing & Boarding' value replaced by `text`."""
    soup = BeautifulSoup(load(), "html.parser")
    for row in soup.select("tr.uael-table-row"):
        cells = row.find_all(["td", "th"])
        if len(cells) == 2 and "skiing" in cells[0].get_text().lower():
            cells[1].select_one(".uael-table__text-inner").string = text
    return str(soup)


@pytest.mark.parametrize("text, expected", [
    ("Closed", ResortStatus.CLOSED),
    ("Open", ResortStatus.OPEN),
    ("Open 9am - 9pm", ResortStatus.OPEN),
    ("900AM - 900PM", ResortStatus.OPEN),   # just the hours, as on Dec 28
    ("9:30 am to 4 pm", ResortStatus.OPEN),
    ("Closed until 4pm", ResortStatus.CLOSED),
    ("Opening December 26", ResortStatus.UNKNOWN),
    ("Opening soon", ResortStatus.UNKNOWN),
    ("Reopens Saturday", ResortStatus.UNKNOWN),
    ("", ResortStatus.UNKNOWN),
    # Mentions "open" as a whole word but doesn't mean open now (0 runs open)
    ("Not open today", ResortStatus.UNKNOWN),
    ("Open Dec 26", ResortStatus.UNKNOWN),
    ("Open December 26", ResortStatus.UNKNOWN),
    ("Will open Saturday", ResortStatus.UNKNOWN),
    ("Open soon", ResortStatus.UNKNOWN),
    # Still open now
    ("Open today", ResortStatus.OPEN),
    ("Open today 9:30am - 4pm", ResortStatus.OPEN),
    ("OPEN", ResortStatus.OPEN),
])
def test_status_matches_whole_words(text, expected):
    assert parse(_with_skiing_status(text), NOW).status == expected


def test_decimal_new_snow_is_rounded_not_misread():
    cell = '<span class="uael-table__text-inner">{}</span>'
    html = load().replace(cell.format("0cm"), cell.format("2.5cm"), 1)  # new snow
    assert parse(html, NOW).new_snow_24h_cm == 3


@pytest.mark.parametrize("name", ["Runs", "Lifts"])
def test_missing_count_rows_raise(name):
    soup = BeautifulSoup(load(), "html.parser")
    for row in soup.select("div.lead-row"):
        if row.select_one(".lead-name").get_text(strip=True) == name:
            row.decompose()
    with pytest.raises(ValueError, match="layout"):
        parse(str(soup), NOW)