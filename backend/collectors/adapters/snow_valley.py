import re
from datetime import datetime

from bs4 import BeautifulSoup

from collectors.numbers import first_amount
from collectors.parsing import (
    fetch_page, open_and_total, report_date, says_closed, says_open, status_with_counts,
)
from collectors.snow_report import SnowReport

SLUG = "snow-valley"
# The print version of the conditions page: same data, much simpler HTML.
REPORT_URL = "https://www.skisnowvalley.com/plan/weather-webcams/print/"
# "900AM - 900PM", "9am - 9pm", "9:30 AM to 4 PM"
_TIME = r"\d{1,2}:?(\d{2})?\s*[ap]\.?m\.?"
_HOURS = re.compile(rf"\s*{_TIME}\s*(-|–|to)\s*{_TIME}\s*", re.IGNORECASE)


def fetch() -> str:
    return fetch_page(REPORT_URL)


def parse(html: str, scraped_at: datetime) -> SnowReport:
    """Turn the page's HTML into a SnowReport. No internet needed, so it's testable."""
    soup = BeautifulSoup(html, "html.parser")
    table = _report_table(soup)
    if "base depth" not in table:
        raise ValueError("report table not found; page layout may have changed")

    runs_open, runs_total = _open_and_total(soup, "Runs")
    lifts_open, lifts_total = _open_and_total(soup, "Lifts")
    today = table.get("skiing & boarding")  # "Closed", "Open", or the hours: "900AM - 900PM"
    status, runs_open = status_with_counts(
        runs_open, lifts_open, closed=says_closed(today),
        open_=says_open(today) or bool(_HOURS.fullmatch(today or "")))

    return SnowReport(
        resort_slug=SLUG,
        status=status,
        scraped_at=scraped_at,
        reported_at=report_date(table.get("report date"), scraped_at),
        base_depth_cm=first_amount(table.get("base depth"), unit="cm"),
        new_snow_24h_cm=first_amount(table.get("new snow"), unit="cm"),
        runs_open=runs_open,
        runs_total=runs_total,
        lifts_open=lifts_open,
        lifts_total=lifts_total,
    )


def _report_table(soup) -> dict[str, str]:
    """Two-column rows like 'Base Depth | 0cm' as {'base depth': '0cm'}.

    Keys are lowercased with any trailing ':' removed. The first occurrence wins.
    """
    table = {}
    for row in soup.select("tr.uael-table-row"):
        cells = [c.get_text(" ", strip=True) for c in row.find_all(["td", "th"])]
        if len(cells) == 2:
            key = cells[0].rstrip(":").strip().lower()
            table.setdefault(key, cells[1])
    return table


def _open_and_total(soup, name):
    """How many runs (or lifts) are open today, day or night, and how many there are.

    Each one is a row with a day and a night icon ("Open Day", "Closed Night"), listed
    under headings like "Runs | 0/21 open". The heading's total is right, but its open
    count stays at 0 on open days, so the rows are counted instead.
    """
    tubing = set(map(id, _tubing_rows(soup)))
    opened, total, headline = 0, 0, None
    current = None
    for element in soup.select("div.lead-row, div.run-row"):
        if "lead-row" in element["class"]:
            label = element.select_one(".lead-name")
            current = label.get_text(strip=True).lower() if label else None
            if current == name.lower() and headline is None:
                headline = open_and_total(element.get_text(" ", strip=True))
        elif current == name.lower() and id(element) not in tubing:
            total += 1
            opened += _is_open(element)
    if headline is None or total != headline[1]:
        raise ValueError(f"found {total} {name.lower()}, but the heading says {headline}; "
                         "page layout may have changed")
    return opened, total


def _tubing_rows(soup):
    """The tubing zones are listed last, also under "Lifts", but aren't ski lifts."""
    heading = soup.find(string=re.compile(r"^\s*Tubing Zones\s*$"))
    return heading.find_all_next("div", class_="run-row") if heading else []


def _is_open(row) -> bool:
    states = [img.get("alt", "").lower() for img in row.select("img")]
    states = [s for s in states if s.startswith(("open", "closed"))]
    if not states:  # reading this as closed would hide an open hill
        raise ValueError(f"no open or closed icon for {row.get_text(' ', strip=True)!r}; "
                         "page layout may have changed")
    return any(s.startswith("open") for s in states)
