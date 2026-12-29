from datetime import datetime, timezone
from pathlib import Path

import pytest

from collectors.adapters.lakeridge import parse
from collectors.snow_report import ResortStatus

# Saved Dec 29, 2026 just after midnight: OPEN. Widget says "29 Dec.", trails 3/22,
# lifts "1 + Claire's Carpet/03", average base "30cm".
FIXTURE = Path(__file__).parent / "fixtures" / "lakeridge_2026-12-29.html"
NOW = datetime(2026, 12, 29, 15, 0, tzinfo=timezone.utc)

TRAILS = '3<span class="small">/22</span>'
LIFTS = '1 + Claire\'s Carpet<span class="small">/03</span>'
DATE = "29 Dec."


def load():
    return FIXTURE.read_text(encoding="utf-8")


def test_parse_open_page():
    report = parse(load(), NOW)

    assert report.status == ResortStatus.OPEN
    assert (report.runs_open, report.runs_total) == (3, 22)
    assert (report.lifts_open, report.lifts_total) == (2, 3)   # 1 chair + the carpet
    assert report.base_depth_cm == 30
    assert report.new_snow_24h_cm is None   # the page's figure is a weather widget's
    # "29 Dec." = midnight Toronto = 05:00 UTC
    assert report.reported_at == datetime(2026, 12, 29, 5, 0, tzinfo=timezone.utc)


@pytest.mark.parametrize("text, expected", [
    ('2<span class="small">/03</span>', (2, 3)),
    ('0<span class="small">/03</span>', (0, 3)),
    ('0 + Claire\'s Carpet<span class="small">/03</span>', (1, 3)),
    ('2 + Claire\'s Carpet + Rope Tow<span class="small">/04</span>', (4, 4)),
])
def test_lift_counts(text, expected):
    report = parse(load().replace(LIFTS, text), NOW)
    assert (report.lifts_open, report.lifts_total) == expected


def test_unreadable_lift_count_raises():
    with pytest.raises(ValueError, match="unreadable"):
        parse(load().replace(LIFTS, 'Claire\'s Carpet only<span class="small">/03</span>'), NOW)


def test_closed_day():
    html = (load().replace(TRAILS, '0<span class="small">/22</span>')
            .replace(LIFTS, '0<span class="small">/03</span>')
            .replace("OPEN: December 27th", "CLOSED"))
    report = parse(html, NOW)
    assert report.status == ResortStatus.CLOSED
    assert report.base_depth_cm == 30        # posted while closed: saved as reported (D26)


def test_zero_open_but_a_trail_listed_open_is_unknown():
    html = load().replace(TRAILS, '0<span class="small">/22</span>')
    assert parse(html, NOW).status == ResortStatus.UNKNOWN


@pytest.mark.parametrize("scraped, page_date, expected", [
    # The page's day, in the scrape's year
    (datetime(2026, 12, 29, 15, 0, tzinfo=timezone.utc), "29 Dec.", datetime(2026, 12, 29, 5, 0, tzinfo=timezone.utc)),
    # New Year: "31 Dec." read on Jan 1 is last year
    (datetime(2027, 1, 1, 15, 0, tzinfo=timezone.utc), "31 Dec.", datetime(2026, 12, 31, 5, 0, tzinfo=timezone.utc)),
    # Evening post of tomorrow's date stays this year
    (datetime(2026, 12, 31, 23, 0, tzinfo=timezone.utc), "1 Jan.", datetime(2027, 1, 1, 5, 0, tzinfo=timezone.utc)),
    # 00:30 UTC on Jan 1 is still Dec 31 in Toronto
    (datetime(2027, 1, 1, 0, 30, tzinfo=timezone.utc), "31 Dec.", datetime(2026, 12, 31, 5, 0, tzinfo=timezone.utc)),
])
def test_report_date_year(scraped, page_date, expected):
    assert parse(load().replace(DATE, page_date), scraped).reported_at == expected


@pytest.mark.parametrize("page_date", ["", "Today", "31 Feb.", "29 Foo."])
def test_unreadable_date_is_none(page_date):
    assert parse(load().replace(DATE, page_date), NOW).reported_at is None


@pytest.mark.parametrize("depth", ['<span class="small">cm</span>', 'TBA<span class="small">cm</span>'])
def test_unreadable_depth_is_none(depth):
    html = load().replace('30cm<span class="small">cm</span>', depth)
    assert parse(html, NOW).base_depth_cm is None


def test_missing_widget_raises():
    with pytest.raises(ValueError, match="layout"):
        parse("<html><body>maintenance</body></html>", NOW)
