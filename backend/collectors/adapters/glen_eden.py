import re
from datetime import datetime

import httpx
from bs4 import BeautifulSoup

from collectors.identity import USER_AGENT
from collectors.numbers import first_amount
from collectors.snow_report import ResortStatus, SnowReport

SLUG = "glen-eden"
REPORT_URL = "https://gleneden.on.ca/at-glen-eden/slope-conditions/"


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

    Reads the site-wide status box in the header (#header-lifts-runs). It holds the
    resort's own open counts ("Open: 2 lifts / 5 runs"), the snow numbers, and every
    run and lift with its status. The page body repeats the same lists.
    """
    soup = BeautifulSoup(html, "html.parser")
    box = soup.select_one("#header-lifts-runs")
    if box is None:
        raise ValueError("status box not found; page layout may have changed")

    lifts_open, runs_open = _open_counts(soup)
    runs = _items(box, "Runs")
    lifts = _items(box, "Lifts")
    conditions = _conditions(box)

    return SnowReport(
        resort_slug=SLUG,
        status=_status(runs_open, runs),
        scraped_at=scraped_at,
        # The box's date ("Tue 29 Dec, 5:20 AM UTC") is when the page was built,
        # not when the report was written, so it isn't a report date.
        reported_at=None,
        base_depth_cm=first_amount(conditions.get("base depth"), unit="cm"),
        # "No"/"Yes" says whether it snowed, not how much: None unless it's in cm
        new_snow_24h_cm=first_amount(conditions.get("new snow (last 24 hours)"), unit="cm"),
        runs_open=runs_open,
        runs_total=len(runs),
        lifts_open=lifts_open,
        lifts_total=len(lifts),
    )


def _open_counts(soup):
    """The header button 'Open: 2 lifts / 5 runs' -> (2, 5)."""
    value = soup.select_one(".site-status .toggle .value")
    match = value and re.search(r"(\d+)\s*lifts?\s*/\s*(\d+)\s*runs?", value.get_text(" ", strip=True), re.I)
    if not match:
        raise ValueError("'Open: X lifts / Y runs' not found; page layout may have changed")
    return int(match.group(1)), int(match.group(2))


def _items(box, kind):
    """Every run (or lift) in the box as a list of True (marked closed) / False."""
    for listing in box.select(".lifts-runs-listing"):
        header = listing.select_one(".type-header")
        if header and header.get_text(strip=True).lower() == kind.lower():
            items = listing.select(".lift-run")
            if items:
                return [_marked_closed(item) for item in items]
    raise ValueError(f"'{kind}' list not found; page layout may have changed")


def _marked_closed(item):
    status = item.select_one(".lift-run__meta-status")
    text = status.get_text(" ", strip=True).lower() if status else ""
    return "closed" in item.get("class", []) or "closed" in text


def _conditions(box):
    """Label/value pairs like 'Base Depth' / '0cm', with lowercased labels."""
    pairs = {}
    for row in box.select(".conditions"):
        label = row.select_one(".label")
        value = row.select_one(".value")
        if label and value:
            pairs.setdefault(label.get_text(" ", strip=True).lower(), value.get_text(" ", strip=True))
    return pairs


def _status(runs_open, runs):
    if runs_open > 0:
        return ResortStatus.OPEN
    if all(runs):  # every run is marked closed
        return ResortStatus.CLOSED
    # 0 open, yet some run isn't marked closed: the page contradicts itself
    return ResortStatus.UNKNOWN
