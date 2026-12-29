import re
from datetime import datetime

import httpx
from bs4 import BeautifulSoup

from collectors.identity import USER_AGENT
from collectors.snow_report import ResortStatus, SnowReport
from collectors.timeutil import toronto_date_to_utc

SLUG = "brimacombe"
REPORT_URL = "https://brimacombe.ca/at-the-brim/snow-conditions-and-trails/"

# "Open", "Open - groomed"; not "Opening at noon"
_OPEN = re.compile(r"^open\b", re.IGNORECASE)
# A session that doesn't run for that trail, or a closed one
_NOT_OPEN = {"closed", "n/a", ""}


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

    The page has a Trail Information and a Lift Information table, each with a Day
    and a Night status. A trail or lift open in either session counts as open, as
    for Horseshoe. Parks have their own table and aren't runs. The summary at the
    top gives day and night counts but no totals, so the tables are counted.
    Brimacombe doesn't report a snow depth.
    """
    soup = BeautifulSoup(html, "html.parser")
    runs = _sessions(soup, "Trail")
    lifts = _sessions(soup, "Lift")

    runs_open = sum(1 for sessions in runs if any(_OPEN.match(s) for s in sessions))
    return SnowReport(
        resort_slug=SLUG,
        status=_status(runs_open, runs),
        scraped_at=scraped_at,
        reported_at=_reported_at(soup.select_one(".sb-date")),
        base_depth_cm=None,
        new_snow_24h_cm=None,
        runs_open=runs_open,
        runs_total=len(runs),
        lifts_open=sum(1 for sessions in lifts if any(_OPEN.match(s) for s in sessions)),
        lifts_total=len(lifts),
    )


def _sessions(soup, name):
    """[(day, night), ...] status text for the table whose name column is `name`."""
    for table in soup.select("table"):
        headers = [th.get_text(" ", strip=True).lower() for th in table.select("thead th")]
        if name.lower() not in headers or "day" not in headers or "night" not in headers:
            continue
        day, night = headers.index("day"), headers.index("night")
        rows = []
        for row in table.select("tbody tr"):
            cells = [td.get_text(" ", strip=True) for td in row.find_all("td")]
            if len(cells) == len(headers):
                rows.append((cells[day], cells[night]))
        if rows:
            return rows
    raise ValueError(f"'{name} Information' table not found; page layout may have changed")


def _reported_at(element):
    """'December 28, 2026' -> midnight Toronto that day, in UTC."""
    if element is None:
        return None
    try:
        day = datetime.strptime(element.get_text(" ", strip=True), "%B %d, %Y").date()
    except ValueError:
        return None
    return toronto_date_to_utc(day)


def _status(runs_open, runs):
    if runs_open > 0:
        return ResortStatus.OPEN
    if all(s.lower() in _NOT_OPEN for sessions in runs for s in sessions) and any(
            s.lower() == "closed" for sessions in runs for s in sessions):
        return ResortStatus.CLOSED
    return ResortStatus.UNKNOWN  # e.g. "On hold", or "Opening at noon"
