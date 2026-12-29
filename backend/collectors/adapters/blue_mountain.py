import json
from datetime import datetime

import httpx

from collectors.identity import USER_AGENT
from collectors.numbers import first_amount
from collectors.snow_report import ResortStatus, SnowReport
from collectors.timeutil import TORONTO, toronto_date_to_utc

SLUG = "blue-mountain"
REPORT_URL = "https://www.bluemountain.ca/mountain/mountain-report"
RAW_EXTENSION = "json"  # fetch() returns the feed's JSON, not a page

# The page's report widget loads this public config, which names the resort's ids and
# the token for the MTNpowder feed. The token is read here at scrape time and never
# stored (D10).
CONFIG_URL = "https://v4.mtnfeed.com/resorts/blue-mountain.json"
FEED_URL = "https://mtnpowder.com/feed/v3.json"


def fetch() -> str:
    """Two requests: the widget config (for the token), then the feed itself.

    The token travels in the feed URL, and an HTTP error's message includes that URL.
    The repo and its Actions logs are public, so feed errors are replaced by a message
    without the URL. Only the feed's reply is returned (and saved as the raw payload).
    """
    config = _get(CONFIG_URL).json()
    token = config.get("bearerToken")
    resort_ids = config.get("resortIds")
    if not isinstance(token, str) or not token or not resort_ids:
        raise ValueError("feed config changed; no token or resort ids found")

    params = [("bearer_token", token)] + [("resortId[]", str(i)) for i in resort_ids]
    try:
        text = _get(FEED_URL, params=params).text
    except httpx.HTTPStatusError as e:
        raise RuntimeError(
            f"HTTP {e.response.status_code} from the MTNpowder feed") from None
    except httpx.HTTPError as e:
        raise RuntimeError(f"{type(e).__name__} reaching the MTNpowder feed") from None
    # The feed doesn't echo the token today; make sure a saved payload never holds it
    return text.replace(token, "[token removed]")


def _get(url, params=None):
    response = httpx.get(
        url,
        params=params,
        headers={"User-Agent": USER_AGENT},
        timeout=20,
        follow_redirects=True,
    )
    response.raise_for_status()
    return response


def parse(text: str, scraped_at: datetime) -> SnowReport:
    """Turn the feed's JSON into a SnowReport. No internet needed, so it's testable.

    The feed gives the resort's own totals (SnowReport.TotalOpenTrails and so on).
    Terrain parks are counted among the trails there, so they're taken back out,
    like at the other hills. Snow amounts come as strings in cm, "--" when not given.
    """
    try:
        resort = json.loads(text)["Resorts"][0]
        report = resort["SnowReport"]
    except (ValueError, KeyError, IndexError, TypeError):
        raise ValueError("snow report not found in the feed; its layout may have changed")
    if not isinstance(report, dict):
        raise ValueError("snow report not found in the feed; its layout may have changed")

    trails_open = _count(report, "TotalOpenTrails")
    trails_total = _count(report, "TotalTrails")
    parks_open = _count(report, "TotalOpenParkTrails", required=False) or 0
    parks_total = _count(report, "TotalParkTrails", required=False) or 0
    runs_open = trails_open - parks_open
    runs_total = trails_total - parks_total

    base_area = report.get("BaseArea") or {}
    all_mountain = report.get("AllMountain") or {}

    return SnowReport(
        resort_slug=SLUG,
        status=_status(resort, runs_open),
        scraped_at=scraped_at,
        reported_at=_reported_at(report.get("LastUpdate")),
        base_depth_cm=_cm(base_area.get("BaseCm")),
        new_snow_24h_cm=_cm(all_mountain.get("Last24HoursCm")),
        new_snow_7d_cm=_cm(all_mountain.get("Last7DaysCm")),
        runs_open=runs_open,
        runs_total=runs_total,
        lifts_open=_count(report, "TotalOpenLifts"),
        lifts_total=_count(report, "TotalLifts"),
    )


def _count(report, key, required=True):
    """A whole-number count from the feed. A required one that's missing raises."""
    value = report.get(key)
    if isinstance(value, int) and not isinstance(value, bool) and value >= 0:
        return value
    if required:
        raise ValueError(f"'{key}' not found in the feed; its layout may have changed")
    return None


def _cm(value):
    """'25' -> 25. '--', '' or None -> None (not reported, never 0)."""
    return first_amount(value) if isinstance(value, str) else None


def _reported_at(text):
    """'2026-12-29T16:28:07-0500' -> midnight Toronto on Dec 29, 2026, in UTC.

    Report dates are stored as the day only, like the other resorts."""
    try:
        stamp = datetime.strptime(text, "%Y-%m-%dT%H:%M:%S%z")
    except (TypeError, ValueError):
        return None
    return toronto_date_to_utc(stamp.astimezone(TORONTO).date())


def _status(resort, runs_open):
    """Open when a run is open. Closed only when every listed trail says closed.

    OperatingStatus isn't used: it already said "Open" days before opening day."""
    if runs_open > 0:
        return ResortStatus.OPEN
    statuses = [
        str(trail.get("StatusEnglish") or trail.get("Status") or "").strip().lower()
        for area in resort.get("MountainAreas") or []
        for trail in area.get("Trails") or []
    ]
    if statuses and all(s.startswith("closed") for s in statuses):
        return ResortStatus.CLOSED
    return ResortStatus.UNKNOWN
