"""Shapes of the API's JSON responses (separate from the collectors' SnowReport)."""

from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, field_validator

from app.history import FULL_DAY_HOURS, REPORTS_ON_HOLD


class ReportOut(BaseModel):
    """The newest snow report for a resort."""
    scraped_at: datetime                 # when we fetched it
    reported_at: datetime | None         # the date on the resort's own page, if any
    status: Literal["open", "closed", "unknown"]
    base_depth_cm: int | None
    new_snow_24h_cm: int | None
    new_snow_7d_cm: int | None
    runs_open: int | None
    runs_total: int | None
    lifts_open: int | None
    lifts_total: int | None


class WeatherHour(BaseModel):
    """One hour of weather: a past observation or a forecast hour."""
    valid_at: datetime
    temperature_c: float | None
    precipitation_mm: float | None
    snowfall_cm: float | None
    wind_kmh: float | None


class Resort(BaseModel):
    """Fields shared by the list and the detail endpoints."""
    slug: str
    name: str
    latitude: float
    longitude: float
    website_url: str | None
    latest_report: ReportOut | None      # None: no report scraped, or the hill is on hold
    weather: WeatherHour | None          # None: no observation yet

    @classmethod
    def from_row(cls, row: dict) -> "Resort":
        return cls(**row, **_nested_from_row(row))


class ResortListItem(Resort):
    """One item of GET /resorts: Resort plus snow that fell in the last 24 h.

    List-only, because only LIST_SQL computes it; the panel reads it from the list.
    """
    snowfall_24h_cm: float | None        # None: too few of the last 24 hours were measured

    @field_validator("snowfall_24h_cm")
    @classmethod
    def _round(cls, value: float | None) -> float | None:
        # The column is REAL, so sums come back like 1.3299999
        return None if value is None else round(value, 2)


class ResortDetail(Resort):
    """GET /resorts/{slug}: everything in Resort, plus links, hours and the forecast."""
    report_url: str | None
    pricing_url: str | None
    hours_text: str | None
    notes: str | None
    forecast: list[WeatherHour]          # newest forecast run, next 72 h, oldest hour first
    forecast_fetched_at: datetime | None  # when that run was fetched

    @classmethod
    def from_row(cls, row: dict, forecast: list[dict]) -> "ResortDetail":
        return cls(**row, **_nested_from_row(row), forecast=forecast,
                   forecast_fetched_at=forecast[0]["fetched_at"] if forecast else None)


class HistoryDay(BaseModel):
    """One Toronto day of the season. None means nothing was reported or measured."""
    date: date
    status: Literal["open", "closed", "unknown"] | None  # open if any report that day said so
    base_depth_cm: int | None            # the day's last
    runs_open: int | None                # the most open at once that day
    runs_total: int | None
    lifts_open: int | None
    lifts_total: int | None
    snowfall_cm: float | None            # Open-Meteo, added up over the day
    partial: bool                        # some of the day's weather hours are missing

    @classmethod
    def from_row(cls, row: dict) -> "HistoryDay":
        snow = row["snowfall_cm"]
        return cls(**{**row, "snowfall_cm": None if snow is None else round(snow, 2)},
                   date=row["day"], partial=row["weather_hours"] < FULL_DAY_HOURS)


class ResortHistory(BaseModel):
    """GET /resorts/{slug}/history: the season so far, and the last 48 h of weather."""
    slug: str
    days: list[HistoryDay]               # oldest first; days with no data are missing
    recent_hours: list[WeatherHour]      # oldest first


def _nested_from_row(row: dict) -> dict:
    """The SQL returns one flat row; group its report and weather columns.

    scraped_at and valid_at are NOT NULL in their tables, so NULL here means
    the LEFT JOIN found no row at all. A hill on hold never shows its report.
    """
    report = None
    if row["scraped_at"] is not None and row["slug"] not in REPORTS_ON_HOLD:
        report = ReportOut(**row)

    weather = None
    if row["weather_valid_at"] is not None:
        weather = WeatherHour(**row, valid_at=row["weather_valid_at"])

    return {"latest_report": report, "weather": weather}


class DriveTime(BaseModel):
    """Driving time and road distance to one resort. None: ORS found no route."""
    minutes: int | None
    km: float | None


class DriveTimes(BaseModel):
    """GET /drive-times: the rounded starting point and a drive time per resort slug."""
    latitude: float
    longitude: float
    resorts: dict[str, DriveTime]


class DrivingRoute(BaseModel):
    """GET /route: the road route by car from the rounded starting point to one resort."""
    latitude: float
    longitude: float
    slug: str
    minutes: int
    km: float
    line: list[tuple[float, float]]  # [latitude, longitude] points along the road
