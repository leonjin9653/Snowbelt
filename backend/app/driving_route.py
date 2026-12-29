"""The road route from the user to one resort, from OpenRouteService (D25).

Like drive_times.py: the API key stays in ORS_API_KEY on the server, the starting
point arrives already rounded to about 1 km, and nothing is stored. ORS's free plan
allows about 2,000 route requests a day; main.py lets the CDN share each answer for
a day per rounded point and resort.
"""

import math
import os

import httpx

ORS_DIRECTIONS_URL = "https://api.heigit.org/openrouteservice/v2/directions/driving-car/geojson"
TIMEOUT_S = 6
# Points closer than this to the simplified line are dropped: about 30 m, invisible
# at the map's zoom levels, and it turns thousands of points into a few hundred
SIMPLIFY_DEGREES = 0.0003
# How far (m) ORS may look for a road from each end. Its default is 350 m, but a
# resort's pin can sit on the slopes (Moonstone's is further than that from any road)
# and the visitor's point is rounded to about 1 km, so it can land in a field or a lake
SNAP_METRES = [5000, 2000]


class RouteUnavailable(Exception):
    """ORS isn't configured, didn't answer in time, found no route, or sent something odd."""


def _distance_to_segment(p, a, b) -> float:
    """How far point p is from the segment a-b (in degrees; fine at this scale)."""
    (px, py), (ax, ay), (bx, by) = p, a, b
    dx, dy = bx - ax, by - ay
    if dx == 0 and dy == 0:
        return math.hypot(px - ax, py - ay)
    t = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
    return math.hypot(px - (ax + t * dx), py - (ay + t * dy))


def simplify(points: list[list[float]], tolerance: float = SIMPLIFY_DEGREES) -> list[list[float]]:
    """Douglas-Peucker: keep the ends, keep the point furthest from the straight line
    between them if it's further than the tolerance, and repeat on each half."""
    if len(points) < 3:
        return points
    keep = [False] * len(points)
    keep[0] = keep[-1] = True
    stack = [(0, len(points) - 1)]
    while stack:
        first, last = stack.pop()
        furthest, index = 0.0, None
        for i in range(first + 1, last):
            d = _distance_to_segment(points[i], points[first], points[last])
            if d > furthest:
                furthest, index = d, i
        if index is not None and furthest > tolerance:
            keep[index] = True
            stack += [(first, index), (index, last)]
    return [p for p, kept in zip(points, keep) if kept]


def driving_route(lat: float, lng: float, resort: dict) -> dict:
    """Return {"minutes": int, "km": float, "line": [[lat, lng], ...]} by car."""
    key = os.environ.get("ORS_API_KEY")
    if not key:
        raise RouteUnavailable("ORS_API_KEY is not set")
    # ORS wants [longitude, latitude]
    body = {"coordinates": [[lng, lat], [resort["longitude"], resort["latitude"]]], "units": "km",
            "radiuses": SNAP_METRES}
    try:
        response = httpx.post(ORS_DIRECTIONS_URL, json=body, timeout=TIMEOUT_S,
                              headers={"Authorization": key})
        response.raise_for_status()
        feature = response.json()["features"][0]
        summary = feature["properties"]["summary"]
        # ORS leaves both out when the trip has no length (the visitor is at the resort)
        seconds, km = summary.get("duration", 0), summary.get("distance", 0)
        coordinates = feature["geometry"]["coordinates"]
    except (httpx.HTTPError, ValueError, KeyError, IndexError, TypeError) as e:
        # Never include the response body: it can echo the request back
        raise RouteUnavailable(f"OpenRouteService failed: {type(e).__name__}") from e
    if len(coordinates) < 2:
        raise RouteUnavailable("OpenRouteService returned an empty route")

    line = simplify(coordinates)
    return {
        "minutes": round(seconds / 60),
        "km": round(km, 1),
        "line": [[round(y, 5), round(x, 5)] for x, y in line],  # back to [lat, lng]
    }
