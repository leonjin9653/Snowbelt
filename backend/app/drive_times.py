"""Driving time from the user to every resort, from OpenRouteService (D7).

One matrix request answers the whole question: the user is the only source and
the resorts are the destinations. ORS returns seconds and kilometres.

The API key lives in the ORS_API_KEY environment variable and never reaches the
browser. ORS's free plan allows a few hundred matrix requests a day, so main.py
lets the CDN cache each answer for a day per rounded location.
"""

import os

import httpx

# api.openrouteservice.org was retired on Nov 24, 2026 (it answers 410 Gone);
# ORS now lives under HeiGIT's unified domain. Existing keys work there.
ORS_MATRIX_URL = "https://api.heigit.org/openrouteservice/v2/matrix/driving-car"
TIMEOUT_S = 5


class DriveTimesUnavailable(Exception):
    """ORS isn't configured, didn't answer in time, or sent something unexpected."""


def drive_times(lat: float, lng: float, resorts: list[dict]) -> dict[str, dict]:
    """Return {slug: {"minutes": int | None, "km": float | None}} for each resort.

    None means ORS found no road route to that resort.
    """
    key = os.environ.get("ORS_API_KEY")
    if not key:
        raise DriveTimesUnavailable("ORS_API_KEY is not set")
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
    try:
        response = httpx.post(ORS_MATRIX_URL, json=body, timeout=TIMEOUT_S,
                              headers={"Authorization": key})
        response.raise_for_status()
        data = response.json()
        durations = data["durations"][0]
        distances = data["distances"][0]
    except (httpx.HTTPError, ValueError, KeyError, IndexError, TypeError) as e:
        # Never include the response body: it can echo the request back
        raise DriveTimesUnavailable(f"OpenRouteService failed: {type(e).__name__}") from e
    if len(durations) != len(resorts) or len(distances) != len(resorts):
        raise DriveTimesUnavailable("OpenRouteService returned the wrong number of results")

    return {
        resort["slug"]: {
            "minutes": None if seconds is None else round(seconds / 60),
            "km": None if km is None else round(km, 1),
        }
        for resort, seconds, km in zip(resorts, durations, distances)
    }
