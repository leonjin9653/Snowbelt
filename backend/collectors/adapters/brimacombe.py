from datetime import datetime

from bs4 import BeautifulSoup

from collectors.parsing import fetch_page, open_if_lifts_run, report_date, says_closed, says_open
from collectors.snow_report import ResortStatus, SnowReport

SLUG = "brimacombe"
REPORT_URL = "https://brimacombe.ca/at-the-brim/snow-conditions-and-trails/"

# A session that doesn't run for that trail
_NO_SESSION = {"n/a", ""}


def fetch() -> str:
    return fetch_page(REPORT_URL)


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
    date = soup.select_one(".sb-date")

    runs_open = sum(any(says_open(s) for s in sessions) for sessions in runs)
    lifts_open = sum(any(says_open(s) for s in sessions) for sessions in lifts)
    status, runs_open = open_if_lifts_run(
        _status(runs_open, runs), runs_open, lifts_open)

    return SnowReport(
        resort_slug=SLUG,
        status=status,
        scraped_at=scraped_at,
        reported_at=report_date(date.get_text(" ", strip=True) if date else None, scraped_at),
        base_depth_cm=None,
        new_snow_24h_cm=None,
        runs_open=runs_open,
        runs_total=len(runs),
        lifts_open=lifts_open,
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


def _status(runs_open, runs):
    if runs_open > 0:
        return ResortStatus.OPEN
    listed = [s for sessions in runs for s in sessions if s.lower() not in _NO_SESSION]
    if listed and all(says_closed(s) for s in listed):
        return ResortStatus.CLOSED
    return ResortStatus.UNKNOWN  # e.g. "On hold", or "Opening at noon"
