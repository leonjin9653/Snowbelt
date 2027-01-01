"""Driving time from the user to every resort, from OpenRouteService (D7).

One matrix request answers the whole question: the user is the only source and
the resorts are the destinations. ORS returns seconds and kilometres.

ORS's free plan allows a few hundred matrix requests a day, so main.py lets the CDN
cache each answer for a day per rounded location.
"""

from app import ors

TIMEOUT_S = 5


def drive_times(lat: float, lng: float, resorts: list[dict]) -> dict[str, dict]:
    """Return {slug: {"minutes": int | None, "km": float | None}} for each resort.

    None means ORS found no road route to that resort.
    """
    if not resorts:
        return {}

    # ORS wants [longitude, latitude], the opposite of how we store points
    locations = [[lng, lat]] + [[r["longitude"], r["latitude"]] for r in resorts]
    body = {
        "locations": locations,
        "sources": [0],
        "destinations": list(range(1, len(locations))),
        "metrics": ["duration", "distance"],
        "units": "km",
    }

    def read(data: dict) -> dict:
        durations, distances = data["durations"][0], data["distances"][0]
        # strict=True raises a ValueError unless there's one result per resort
        return {
            resort["slug"]: {
                "minutes": None if seconds is None else round(seconds / 60),
                "km": None if km is None else round(km, 1),
            }
            for resort, seconds, km in zip(resorts, durations, distances, strict=True)
        }

    return ors.ask("matrix/driving-car", body, TIMEOUT_S, read)
