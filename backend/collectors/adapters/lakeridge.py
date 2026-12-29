import re
from datetime import date, datetime

import httpx
from bs4 import BeautifulSoup

from collectors.identity import USER_AGENT
from collectors.numbers import first_amount
from collectors.snow_report import ResortStatus, SnowReport
from collectors.timeutil import TORONTO, toronto_date_to_utc

SLUG = "lakeridge"
REPORT_URL = "https://ski-lakeridge.com/skiing-snowboarding/trail-status/"

_MONTHS = {m: i for i, m in enumerate(
    ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"], 1)}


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

    Reads the snow widget: its date ("29 Dec."), trails ("3/22"), lifts
    ("1 + Claire's Carpet/03") and average base depth. The resort's trail count
    includes its terrain park and tube park; it's used as given.

    The "Fresh snow" figure on the page comes from a weather widget, not from the
    resort's report, so new snow stays None (Open-Meteo gives us snowfall anyway).
    """
    soup = BeautifulSoup(html, "html.parser")
    widget = soup.select_one(".snow-widget")
    if widget is None:
        raise ValueError("snow widget not found; page layout may have changed")

    runs_open, runs_total = _count(widget, ".ski")
    lifts_open, lifts_total = _count(widget, ".lifst, .lifts")  # sic: the site's class
    depth = widget.select_one(".depth .top")

    return SnowReport(
        resort_slug=SLUG,
        status=_status(soup, runs_open),
        scraped_at=scraped_at,
        reported_at=_reported_at(widget.select_one(".head .date"), scraped_at),
        base_depth_cm=first_amount(depth.get_text(" ", strip=True) if depth else None, unit="cm"),
        new_snow_24h_cm=None,
        runs_open=runs_open,
        runs_total=runs_total,
        lifts_open=lifts_open,
        lifts_total=lifts_total,
    )


def _count(widget, selector):
    """'3/22' -> (3, 22). '1 + Claire's Carpet/03' -> (2, 3): each named extra lift
    after a '+' is one more open lift (the total of 3 includes the carpet)."""
    top = widget.select_one(f":is({selector}) .top")
    total = top and top.select_one(".small")
    if not top or not total:
        raise ValueError(f"'{selector}' count not found; page layout may have changed")
    total_match = re.search(r"\d+", total.get_text())
    total.extract()
    parts = [p.strip() for p in top.get_text(" ", strip=True).split("+")]
    open_match = re.fullmatch(r"\d+", parts[0])
    if not total_match or not open_match:
        raise ValueError(f"'{selector}' count unreadable; page layout may have changed")
    extras = sum(1 for p in parts[1:] if p)
    return int(open_match.group()) + extras, int(total_match.group())


def _reported_at(element, scraped_at):
    """'29 Dec.' -> midnight Toronto that day, in UTC.

    The page gives no year, so take the year that puts the date closest to the
    scrape day: '31 Dec.' read on Jan 1 is last year, and '1 Jan.' posted on the
    evening of Dec 31 is next year."""
    if element is None:
        return None
    match = re.search(r"(\d{1,2})\s*([A-Za-z]{3})", element.get_text(" ", strip=True))
    if not match or match.group(2).lower() not in _MONTHS:
        return None
    today = scraped_at.astimezone(TORONTO).date()
    month, day_of_month = _MONTHS[match.group(2).lower()], int(match.group(1))
    candidates = []
    for year in (today.year - 1, today.year, today.year + 1):
        try:
            candidates.append(date(year, month, day_of_month))
        except ValueError:  # "31 Feb.", or "29 Feb." outside a leap year
            pass
    if not candidates:
        return None
    return toronto_date_to_utc(min(candidates, key=lambda d: abs(d - today)))


def _status(soup, runs_open):
    if runs_open > 0:
        return ResortStatus.OPEN
    statuses = [row.select("td.amount")[-1].get_text(" ", strip=True).upper()
                for row in soup.select("tr.price") if row.select("td.amount")]
    if statuses and all(s == "CLOSED" for s in statuses):
        return ResortStatus.CLOSED
    return ResortStatus.UNKNOWN
