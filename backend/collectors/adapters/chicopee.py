import re
from datetime import datetime

import httpx
from bs4 import BeautifulSoup

from collectors.identity import USER_AGENT
from collectors.numbers import first_amount
from collectors.snow_report import ResortStatus, SnowReport
from collectors.timeutil import toronto_date_to_utc

SLUG = "chicopee"
REPORT_URL = "https://www.chicopee.ca/activity-report"

_OPEN_NOW = re.compile(r"open(\s+(today|now|daily))?[.!]?", re.IGNORECASE)


def fetch() -> str:
    response = httpx.get(
        REPORT_URL,
        headers={"User-Agent": USER_AGENT},
        timeout=20,
        follow_redirects=True,
    )
    response.raise_for_status()
    return response.text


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

    return SnowReport(
        resort_slug=SLUG,
        status=_status(_value(report, ".sr-status"), runs_open),
        scraped_at=scraped_at,
        reported_at=_reported_at(_value(report, ".sr-date")),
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
    match = re.fullmatch(r"(\d+)\s*/\s*(\d+)", _value(report, selector) or "")
    if not match:
        raise ValueError(f"'{selector}' count not found; page layout may have changed")
    return int(match.group(1)), int(match.group(2))


def _reported_at(text):
    """'Apr 6, 2026, 2:04 p.m.' -> midnight Toronto on Apr 6, 2026, in UTC.

    Report dates are stored as the day only, like the other resorts."""
    match = text and re.match(r"([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),\s*(\d{4})", text)
    if not match:
        return None
    try:
        day = datetime.strptime(" ".join(match.groups()), "%b %d %Y").date()
    except ValueError:
        return None
    return toronto_date_to_utc(day)


def _status(text, runs_open):
    if runs_open > 0:
        return ResortStatus.OPEN
    words = " ".join((text or "").lower().split())
    if re.search(r"\bclosed\b", words):
        return ResortStatus.CLOSED
    if _OPEN_NOW.fullmatch(words):
        return ResortStatus.OPEN
    return ResortStatus.UNKNOWN
