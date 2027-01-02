from datetime import datetime

from bs4 import BeautifulSoup

from collectors.numbers import first_amount
from collectors.parsing import fetch_page, open_if_lifts_run, says_closed, says_open
from collectors.snow_report import ResortStatus, SnowReport

SLUG = "dagmar"
REPORT_URL = "https://www.skidagmar.com/trailmap/"

# Rows with this difficulty icon are terrain parks, which aren't counted as runs
_PARK_ICON = "terrainpark"


def fetch() -> str:
    return fetch_page(REPORT_URL)


def parse(html: str, scraped_at: datetime) -> SnowReport:
    """Turn the page's HTML into a SnowReport. No internet needed, so it's testable.

    The page has a "DAILY CONDITIONS" box (snow base, new snow) and two tables,
    LIFTS and RUNS, with one row per lift or run and its status. There's no
    report date on the page, so reported_at stays None.
    """
    soup = BeautifulSoup(html, "html.parser")
    lifts = _statuses(soup, "LIFTS")
    runs = _statuses(soup, "RUNS", skip_parks=True)
    conditions = _conditions(soup)

    runs_open = sum(says_open(s) for s in runs)
    lifts_open = sum(says_open(s) for s in lifts)
    status, runs_open = open_if_lifts_run(
        _status(runs_open, runs), runs_open, lifts_open)

    return SnowReport(
        resort_slug=SLUG,
        status=status,
        scraped_at=scraped_at,
        reported_at=None,
        base_depth_cm=first_amount(conditions.get("snow base"), unit="cm"),
        new_snow_24h_cm=first_amount(conditions.get("new snow"), unit="cm"),
        runs_open=runs_open,
        runs_total=len(runs),
        lifts_open=lifts_open,
        lifts_total=len(lifts),
    )


def _statuses(soup, title, skip_parks=False):
    """The status text of every row in the table headed `title` (LIFTS or RUNS)."""
    for table in soup.select("table"):
        headers = [th.get_text(strip=True).upper() for th in table.select("th")]
        if title not in headers:
            continue
        statuses = []
        for row in table.select("tr"):
            cells = row.find_all("td")
            if len(cells) != 4:
                continue  # the header row, or something that isn't a lift or run
            icon = cells[0].find("img")
            if skip_parks and icon and _PARK_ICON in icon.get("src", ""):
                continue
            statuses.append(cells[3].get_text(" ", strip=True))
        if statuses:
            return statuses
    raise ValueError(f"'{title}' table not found; page layout may have changed")


def _conditions(soup):
    """'Snow Base: 40cm' lines from the DAILY CONDITIONS box as {'snow base': '40cm'}."""
    for box in soup.select(".vc_message_box"):
        if "daily conditions" not in box.get_text(" ", strip=True).lower():
            continue
        pairs = {}
        for p in box.find_all("p"):
            label, sep, value = p.get_text(" ", strip=True).partition(":")
            if sep and value.strip():
                pairs.setdefault(label.strip().lower(), value.strip())
        return pairs
    return {}  # optional: depth and new snow become None, the runs still count


def _status(runs_open, runs):
    if runs_open > 0:
        return ResortStatus.OPEN
    if all(says_closed(s) for s in runs):
        return ResortStatus.CLOSED
    return ResortStatus.UNKNOWN  # e.g. "ON HOLD" everywhere, or "OPENS AT NOON"
