import re
from datetime import datetime

from bs4 import BeautifulSoup

from collectors.numbers import first_amount
from collectors.parsing import fetch_page, open_and_total, status_with_counts
from collectors.snow_report import SnowReport

SLUG = "moonstone"
REPORT_URL = "https://www.mountstlouis.com/status/"


def fetch() -> str:
    return fetch_page(REPORT_URL)


def parse(html: str, scraped_at: datetime) -> SnowReport:
    """Turn the page's HTML into a SnowReport. No internet needed, so it's testable."""
    soup = BeautifulSoup(html, "html.parser")
    runs_open, runs_total = _open_and_total(soup, "open-slopes")
    lifts_open, lifts_total = _open_and_total(soup, "open-lifts")
    # Not closed, but no run open yet, is "unknown": e.g. early morning, hours listed
    status, runs_open = status_with_counts(runs_open, lifts_open, closed=_closed_today(soup))

    return SnowReport(
        resort_slug=SLUG,
        status=status,
        scraped_at=scraped_at,
        base_depth_cm=_base_depth_cm(soup),
        runs_open=runs_open,
        runs_total=runs_total,
        lifts_open=lifts_open,
        lifts_total=lifts_total,
    )


# Every element below is on every saved page. If one is missing, the layout changed:
# raise, so the run is logged as failed instead of saving an empty "success".

def _require(soup, selector, what):
    element = soup.select_one(selector)
    if element is None:
        raise ValueError(f"{what} ({selector}) not found; page layout may have changed")
    return element


def _open_and_total(soup, section_id):
    """Read a heading like '0/37 Open Slopes' and return (0, 37)."""
    link = _require(soup, f'a[href="#{section_id}"]', f"{section_id} heading")
    counts = open_and_total(link.get_text())
    if counts is None:
        raise ValueError(f"no 'open/total' count in {section_id} heading "
                         f"{link.get_text(' ', strip=True)!r}; page layout may have changed")
    return counts


def _base_depth_cm(soup):
    text = _require(soup, "div#base", "base depth box").get_text(" ", strip=True)
    # Early in the season the box says "Base Depth: 0" with no unit. Any other number needs
    # "cm", so a date or inches is never read as a depth. A blank box is None, not 0.
    if re.search(r":\s*0$", text):
        return 0
    return first_amount(text, unit="cm")


def _closed_today(soup):
    hours = _require(soup, "table.hours tr.active td", "today's row in the hours table")
    return "closed" in hours.get_text().lower()
