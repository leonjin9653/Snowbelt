from datetime import datetime

from bs4 import BeautifulSoup

from collectors.numbers import first_amount
from collectors.parsing import (
    fetch_page, open_and_total, report_date, says_closed, says_open, status_with_counts,
)
from collectors.snow_report import SnowReport

SLUG = "chicopee"
REPORT_URL = "https://www.chicopee.ca/activity-report"


def fetch() -> str:
    return fetch_page(REPORT_URL)


def parse(html: str, scraped_at: datetime) -> SnowReport:
    """Turn the page's HTML into a SnowReport. No internet needed, so it's testable.

    The site is a JavaScript app, but the server renders the report into the HTML:
    a .snow-report block of lines like '# Of Lifts Open: <span>0 / 6</span>'. The
    note under it (e.g. "We have closed for the 2025-2026 Winter Season") is free
    text that can be left over from last season, so it's never read.

    The report's own date is kept, so a page nobody has updated this season shows
    as out of date on the map instead of passing for today's report.
    """
    soup = BeautifulSoup(html, "html.parser")
    report = soup.select_one(".snow-report")
    if report is None:
        raise ValueError("snow report block not found; page layout may have changed")

    lifts_open, lifts_total = _count(report, ".sr-lifts-open")
    runs_open, runs_total = _count(report, ".sr-trails-open")
    words = _value(report, ".sr-status")
    status, runs_open = status_with_counts(
        runs_open, lifts_open, closed=says_closed(words), open_=says_open(words))

    return SnowReport(
        resort_slug=SLUG,
        status=status,
        scraped_at=scraped_at,
        reported_at=report_date(_value(report, ".sr-date"), scraped_at),
        base_depth_cm=first_amount(_value(report, ".sr-average-base"), unit="cm"),
        # The daily report's "Natural Snow" amount, read as the last day's snowfall
        new_snow_24h_cm=first_amount(_value(report, ".sr-natural-snow"), unit="cm"),
        runs_open=runs_open,
        runs_total=runs_total,
        lifts_open=lifts_open,
        lifts_total=lifts_total,
    )


def _value(report, selector):
    """The <span> text of one report line, or None if the line is missing."""
    span = report.select_one(f"{selector} span")
    return span.get_text(" ", strip=True) if span else None


def _count(report, selector):
    """'0 / 6' -> (0, 6)."""
    counts = open_and_total(_value(report, selector))
    if counts is None:
        raise ValueError(f"'{selector}' count not found; page layout may have changed")
    return counts
