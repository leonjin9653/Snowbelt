from datetime import datetime

from bs4 import BeautifulSoup

from collectors.numbers import first_amount
from collectors.parsing import fetch_page, open_and_total, open_if_lifts_run, says_closed
from collectors.snow_report import ResortStatus, SnowReport

SLUG = "boler"
# The trail map page holds the report: the "Today at Boler Mountain" counts, every
# trail and lift with its status, and a Snow Conditions table.
REPORT_URL = "https://www.bolermountain.com/trailmap/"


def fetch() -> str:
    return fetch_page(REPORT_URL)


def parse(html: str, scraped_at: datetime) -> SnowReport:
    """Turn the page's HTML into a SnowReport. No internet needed, so it's testable.

    Open and total counts are the resort's own ("Trails Open - 3/15"). Its trail
    list also has a terrain park and a bike trail, so counting the list would
    disagree with the resort. There's no report date on the page.
    """
    soup = BeautifulSoup(html, "html.parser")
    runs_open, runs_total = _count(soup, "Trails Open")
    lifts_open, lifts_total = _count(soup, "Lifts Open")
    snow = _snow_table(soup)

    status, runs_open = open_if_lifts_run(
        _status(soup, runs_open), runs_open, lifts_open)

    return SnowReport(
        resort_slug=SLUG,
        status=status,
        scraped_at=scraped_at,
        reported_at=None,
        base_depth_cm=first_amount(snow.get("base depth"), unit="cm"),
        new_snow_24h_cm=first_amount(snow.get("new snow"), unit="cm"),
        runs_open=runs_open,
        runs_total=runs_total,
        lifts_open=lifts_open,
        lifts_total=lifts_total,
    )


def _count(soup, label):
    """'Trails Open - 0/15' -> (0, 15). The panel repeats on the page; the first wins."""
    for line in soup.select(".conditionsCon .conditions-line"):
        text = line.get_text(" ", strip=True)
        if text.lower().startswith(label.lower()):
            if counts := open_and_total(text):
                return counts
    raise ValueError(f"'{label} - X/Y' not found; page layout may have changed")


def _snow_table(soup):
    """The Snow Conditions table as {'base depth': '30 cm', 'new snow': ''}."""
    table = soup.select_one("table.snowconditionTable")
    pairs = {}
    if table is None:
        return pairs  # optional: depth and new snow become None
    for row in table.select("tr"):
        cells = row.find_all("td")
        if len(cells) == 2:
            pairs.setdefault(cells[0].get_text(" ", strip=True).lower(),
                             cells[1].get_text(" ", strip=True))
    return pairs


def _status(soup, runs_open):
    if runs_open > 0:
        return ResortStatus.OPEN
    trails = soup.select("table.skiSnowTable tbody tr")
    statuses = [row.find_all("td")[-1].get_text(strip=True)
                for row in trails if row.find_all("td")]
    if statuses and all(says_closed(s) for s in statuses):
        return ResortStatus.CLOSED
    return ResortStatus.UNKNOWN
