"""Is the collected data fresh? Used by GET /health/freshness (D21).

Each scheduled job saves rows with a timestamp. If the newest one is older than
the job's limit, the job has stopped running (the scheduler, a token or GitHub),
which nothing else would notice: a run that never starts can't turn red.
"""

from datetime import datetime, timedelta

# How old each job's newest row may get before it counts as stopped (Leon, Dec 29).
FRESHNESS_LIMITS = {
    "observations": timedelta(hours=3),    # hourly weather: 2 missed runs + slack
    "forecast": timedelta(hours=13),       # every 6 h: 2 missed runs + slack
    "snow_reports": timedelta(hours=24),   # 3x a day, with a 15 h overnight gap
}


def freshness(newest: dict, now: datetime) -> tuple[bool, dict]:
    """newest: {"observations": datetime or None, ...}, the newest row per job.

    Returns (all fresh?, per-job details). A job with no rows at all is not fresh.
    """
    checks = {}
    for name, limit in FRESHNESS_LIMITS.items():
        latest = newest.get(name)
        age = None if latest is None else now - latest
        checks[name] = {
            "newest": None if latest is None else latest.isoformat(),
            "age_minutes": None if age is None else int(age.total_seconds() // 60),
            "limit_minutes": int(limit.total_seconds() // 60),
            "ok": age is not None and age <= limit,
        }
    return all(c["ok"] for c in checks.values()), checks
