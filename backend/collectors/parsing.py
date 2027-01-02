"""What the resort adapters share: fetching a page, and reading counts, dates and
"open" / "closed" wording. (Snow amounts are in numbers.py.)"""

import re
import time
from datetime import date, datetime

import httpx

from collectors.identity import USER_AGENT
from collectors.snow_report import ResortStatus
from collectors.timeutil import TORONTO, toronto_date_to_utc

RETRY_WAIT_S = 10


def fetch_page(url: str) -> str:
    """The page's HTML. A timeout, a dropped connection or a server error (5xx) gets one
    more try; a refusal such as 403 never does, because asking again would be pushy."""
    try:
        return _get(url)
    except httpx.TransportError as e:
        reason = type(e).__name__
    except httpx.HTTPStatusError as e:
        # cf-mitigated: Cloudflare turned us away on purpose, whatever the status code
        if e.response.status_code < 500 or "cf-mitigated" in e.response.headers:
            raise
        reason = f"HTTP {e.response.status_code}"
    print(f"{url}: {reason}, trying once more in {RETRY_WAIT_S} s")
    time.sleep(RETRY_WAIT_S)
    return _get(url)


def _get(url):
    response = httpx.get(url, headers={"User-Agent": USER_AGENT}, timeout=20,
                         follow_redirects=True)
    response.raise_for_status()  # raises an error on 404, 500, etc.
    return response.text


def open_and_total(text: str | None) -> tuple[int, int] | None:
    """'Trails Open - 3/15' -> (3, 15), or None if there's no such count."""
    match = re.search(r"(\d+)\s*/\s*(\d+)", text or "")
    return (int(match.group(1)), int(match.group(2))) if match else None


_MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august",
           "september", "october", "november", "december"]


def report_date(text: str | None, scraped_at: datetime) -> datetime | None:
    """'December 28, 2026' or 'Saturday, Jan 2 2027' -> midnight Toronto that day, in UTC.

    None when there's no clear date: it's an optional field, so a typo isn't worth
    failing the scrape. One typo is corrected: in January, a January date with last
    year's number ("January 2, 2026" read on January 2, 2027).
    """
    match = re.search(r"([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})\b", text or "")
    if not match:
        return None
    name, day, year = match.group(1).lower(), int(match.group(2)), int(match.group(3))
    month = next((i for i, m in enumerate(_MONTHS, 1) if m.startswith(name)
                  or name == "sept" and i == 9), None)
    today = scraped_at.astimezone(TORONTO).date()
    if month == 1 and today.month == 1 and year == today.year - 1:
        year = today.year
    try:
        return toronto_date_to_utc(date(year, month, day)) if month else None
    except ValueError:  # "February 30"
        return None


# "Open", "Open today", "OPEN - NIGHT ONLY", "Open 9am - 9pm" mean open now. Wording
# about another time ("Open Saturday", "Open Jan 9", "Open soon", "Opens at noon",
# "Not open today") proves nothing about now.
_OTHER_TIME = re.compile(
    r"\b(soon|tomorrow|next"
    r"|(mon|tues?|wed(nes)?|thu(rs)?|fri|sat(ur)?|sun)(day)?s?"
    r"|(jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)[a-z]*\.?\s*\d+"
    r"|may\s*\d+)\b", re.IGNORECASE)


def says_open(text: str | None) -> bool:
    words = (text or "").strip()
    return bool(re.match(r"open\b", words, re.IGNORECASE)) and not _OTHER_TIME.search(words)


def says_closed(text: str | None) -> bool:
    """'Closed', 'CLOSED FOR SEASON', 'Currently closed'. Not 'Open, tubing closed'."""
    words = (text or "").strip()
    return bool(re.search(r"\bclosed\b", words, re.IGNORECASE)) and not says_open(words)


def status_with_counts(runs_open: int, lifts_open: int, *, closed: bool, open_: bool = False
                       ) -> tuple[ResortStatus, int | None]:
    """(status, runs open) for a resort that gives both a status in words and counts.

    A resort that closes for the day can leave yesterday's run list up. If it says
    closed and no lift runs, it's closed, and the leftover run count becomes None: we
    don't know it. If it says closed but lifts are running, the page contradicts
    itself, so the status is unknown.
    """
    if closed:
        if lifts_open:
            return ResortStatus.UNKNOWN, runs_open
        return ResortStatus.CLOSED, None if runs_open else runs_open
    if open_:
        return ResortStatus.OPEN, runs_open
    if runs_open:
        return open_if_lifts_run(ResortStatus.OPEN, runs_open, lifts_open)
    return ResortStatus.UNKNOWN, runs_open


def open_if_lifts_run(status: ResortStatus, runs_open: int | None, lifts_open: int
                      ) -> tuple[ResortStatus, int | None]:
    """(status, runs open), but closed when "open" came only from the run list and no lift runs.

    A hill can mark its runs open the day before it opens, or leave them up after the
    lifts stop. Nobody can ski them, so the run count becomes None, as above.
    """
    if status == ResortStatus.OPEN and lifts_open == 0:
        return ResortStatus.CLOSED, None
    return status, runs_open
