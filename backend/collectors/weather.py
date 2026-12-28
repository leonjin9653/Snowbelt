import time
from datetime import datetime, timezone

import httpx
from pydantic import AwareDatetime, BaseModel

from collectors.identity import WEATHER_USER_AGENT

OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast"
HOURLY_VARS = ["temperature_2m", "precipitation", "snowfall", "wind_speed_10m"]

# Open-Meteo sometimes times out or says "too many requests" (429) for a moment.
# Wait and try again before calling the fetch failed: 3 tries, 10 s then 30 s apart.
RETRY_WAITS = [10, 30]
MAX_RETRY_AFTER = 60  # never wait longer than this, whatever Retry-After asks for


def _should_retry(response: httpx.Response) -> bool:
    return response.status_code == 429 or response.status_code >= 500


def _wait_for(response: httpx.Response | None, default: float) -> float:
    """The server's Retry-After (in seconds) if it sent one, else our own wait."""
    header = response.headers.get("Retry-After") if response is not None else None
    if header and header.isdigit():
        return min(float(header), MAX_RETRY_AFTER)
    return default


class WeatherObservation(BaseModel):
    valid_at: AwareDatetime
    temperature_c: float | None
    precipitation_mm: float | None
    snowfall_cm: float | None
    wind_kmh: float | None
    is_forecast: bool


def fetch(latitude: float, longitude: float, past_hours: int, forecast_hours: int) -> dict:
    params = {
        "latitude": latitude,
        "longitude": longitude,
        "hourly": ",".join(HOURLY_VARS),
        "timeformat": "unixtime",
        "temperature_unit": "celsius",
        "wind_speed_unit": "kmh",
        "precipitation_unit": "mm",
        "past_hours": past_hours,
        "forecast_hours": forecast_hours,
    }
    headers = {"User-Agent": WEATHER_USER_AGENT}
    for attempt, wait in enumerate([*RETRY_WAITS, None]):
        last_try = wait is None
        try:
            response = httpx.get(OPEN_METEO_URL, params=params, headers=headers, timeout=20)
        except httpx.TransportError:  # timeouts, refused or dropped connections
            if last_try:
                raise
            sleep(wait)
            continue
        if _should_retry(response) and not last_try:
            sleep(_wait_for(response, wait))
            continue
        response.raise_for_status()
        return response.json()
    raise AssertionError("unreachable")  # the last try always returns or raises


def sleep(seconds: float) -> None:
    """Kept separate so tests can skip the waiting."""
    time.sleep(seconds)


def parse(data: dict, fetched_at: datetime) -> list[WeatherObservation]:
    hourly = data["hourly"]
    for var in HOURLY_VARS:
        if len(hourly[var]) != len(hourly["time"]):
            raise ValueError(f"Open-Meteo returned {len(hourly[var])} {var} values "
                             f"for {len(hourly['time'])} hours")
    observations = []
    for i, unix_time in enumerate(hourly["time"]):
        valid_at = datetime.fromtimestamp(unix_time, tz=timezone.utc)
        observations.append(
            WeatherObservation(
                valid_at=valid_at,
                temperature_c=hourly["temperature_2m"][i],
                precipitation_mm=hourly["precipitation"][i],
                snowfall_cm=hourly["snowfall"][i],
                wind_kmh=hourly["wind_speed_10m"][i],
                is_forecast=valid_at > fetched_at,
            )
        )
    return observations