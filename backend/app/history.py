"""A hill's season so far, for GET /resorts/{slug}/history."""

from datetime import date, datetime, timezone
from zoneinfo import ZoneInfo

TORONTO = ZoneInfo("America/Toronto")
SEASON_STARTS = (8, 1)  # August 1: well after one ski season and before the next

# A Toronto day has 24 hours, or 23 on the day the clocks go forward. Fewer than this
# many hours of weather means the day's snowfall total is missing some.
FULL_DAY_HOURS = 23


def season_start(now: datetime) -> datetime:
    """The start of the ski season `now` falls in: the last August 1, Toronto time."""
    today: date = now.astimezone(TORONTO).date()
    year = today.year if (today.month, today.day) >= SEASON_STARTS else today.year - 1
    return datetime(year, *SEASON_STARTS, tzinfo=TORONTO).astimezone(timezone.utc)
