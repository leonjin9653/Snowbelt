"""A hill's season so far, for GET /resorts/{slug}/history, and the hills on hold."""

from datetime import date, datetime, timezone
from zoneinfo import ZoneInfo

TORONTO = ZoneInfo("America/Toronto")
SEASON_STARTS = (8, 1)  # August 1: well after one ski season and before the next

# A Toronto day has 24 hours, or 23 on the day the clocks go forward. Fewer than this
# many hours of weather means the day's snowfall total is missing some.
FULL_DAY_HOURS = 23

# Hills whose reports snowbelt may not publish until they give permission (Blue Mountain
# D10, Horseshoe D27). Every endpoint gives only their weather, which is ours to show; the
# reports collected before the hold stay in the database. Take a hill out of here once it
# says yes in writing.
REPORTS_ON_HOLD = {"blue-mountain", "horseshoe"}
REPORT_FIELDS = ("status", "base_depth_cm", "runs_open", "runs_total", "lifts_open", "lifts_total")


def without_report(row: dict) -> dict:
    """The same day with everything the resort reported removed."""
    return {**row, **dict.fromkeys(REPORT_FIELDS)}


def season_start(now: datetime) -> datetime:
    """The start of the ski season `now` falls in: the last August 1, Toronto time."""
    today: date = now.astimezone(TORONTO).date()
    year = today.year if (today.month, today.day) >= SEASON_STARTS else today.year - 1
    return datetime(year, *SEASON_STARTS, tzinfo=TORONTO).astimezone(timezone.utc)
