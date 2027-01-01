"""Asking OpenRouteService (D7, D25): what drive_times.py and driving_route.py share.

The API key lives in the ORS_API_KEY environment variable and never reaches the browser.
"""

import os
from collections.abc import Callable

import httpx

# api.openrouteservice.org was retired on Nov 24, 2026 (it answers 410 Gone);
# ORS now lives under HeiGIT's unified domain. Existing keys work there.
BASE_URL = "https://api.heigit.org/openrouteservice/v2"


class Unavailable(Exception):
    """ORS isn't configured, didn't answer in time, or sent something unexpected."""


def ask(path: str, body: dict, timeout_s: float, read: Callable[[dict], dict]) -> dict:
    """POST `body` to ORS and return read(answer).

    `read` picks out what we need. If the answer isn't shaped as it expects, that's
    Unavailable too, so a strange answer is a clean 502 and never a crash.
    """
    key = os.environ.get("ORS_API_KEY")
    if not key:
        raise Unavailable("ORS_API_KEY is not set")
    try:
        response = httpx.post(f"{BASE_URL}/{path}", json=body, timeout=timeout_s,
                              headers={"Authorization": key})
        response.raise_for_status()
        return read(response.json())
    except (httpx.HTTPError, ValueError, KeyError, IndexError, TypeError, AttributeError) as e:
        # Never include the response body: it can echo the request back
        raise Unavailable(f"OpenRouteService failed: {type(e).__name__}") from e
