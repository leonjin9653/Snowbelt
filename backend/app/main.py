import os
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from urllib.parse import urlencode

import psycopg
from fastapi import Depends, FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, RedirectResponse

from app import driving_route, drive_times, freshness, history, ors, queries
from app.database import get_conn, pool
from app.models import (DriveTimes, DrivingRoute, HistoryDay, Resort, ResortDetail,
                        ResortHistory)


@asynccontextmanager
async def lifespan(app: FastAPI):
    pool.open()
    yield
    pool.close()


app = FastAPI(title="snowbelt API", lifespan=lifespan)

# Browsers only let a page call an API on another origin if the API allows it (CORS).
# Comma-separated list; the default is Vite's dev server.
ALLOWED_ORIGINS = [origin.strip() for origin in
                   os.environ.get("CORS_ORIGINS", "http://localhost:5173").split(",")]
app.add_middleware(CORSMiddleware, allow_origins=ALLOWED_ORIGINS, allow_methods=["GET"])

# Successful resort responses may be cached by Vercel's CDN for 5 minutes and then
# served stale for up to 10 more while one request refreshes them in the background.
# The data changes at most hourly, and the cache keeps a burst of visitors (or a
# script hammering the API) from reaching the function and Neon on every request.
# The CORS middleware sends "Vary: Origin", so each site gets its own cached copy.
# Errors and /health are never cached.
RESORTS_CACHE_CONTROL = "public, max-age=0, s-maxage=300, stale-while-revalidate=600"
# Roads don't change hour to hour, and ORS's free plan has a daily limit, so a drive
# time answer is shared for a day by everyone in the same ~1 km square (the URL
# carries the rounded location, so it is the cache key).
DRIVE_TIMES_CACHE_CONTROL = "public, max-age=0, s-maxage=86400"


def _turned_away(request: Request) -> JSONResponse | RedirectResponse | None:
    """An answer that needs no database, for requests that would sidestep the CDN's cache.

    The CDN keeps one copy per address and per Origin header. Made-up origins and extra
    query strings would each miss it, and a script could send every request on to Neon.
    """
    origin = request.headers.get("origin")
    if origin is not None and origin not in ALLOWED_ORIGINS:
        return JSONResponse(status_code=403, content={"detail": "This origin isn't allowed"})
    if request.url.path.startswith("/resorts") and request.url.query:
        return RedirectResponse(request.url.path, status_code=308)
    return None


@app.middleware("http")
async def cache_headers(request: Request, call_next):
    response = _turned_away(request) or await call_next(request)
    path = request.url.path
    if response.status_code != 200:
        response.headers["Cache-Control"] = "no-store"
    elif path.startswith("/resorts"):
        response.headers["Cache-Control"] = RESORTS_CACHE_CONTROL
    elif path in ("/drive-times", "/route"):
        response.headers["Cache-Control"] = DRIVE_TIMES_CACHE_CONTROL
    else:
        response.headers["Cache-Control"] = "no-store"
    return response


@app.exception_handler(psycopg.OperationalError)
def database_down(request: Request, error: psycopg.OperationalError):
    """Neon didn't answer in time, or dropped the connection (PoolTimeout is one of these)."""
    return JSONResponse(status_code=503, content={"detail": "The database isn't answering right now"})


@app.api_route("/health", methods=["GET", "HEAD"])  # some uptime monitors send HEAD
def health():
    return {"status": "ok"}


@app.api_route("/health/freshness", methods=["GET", "HEAD"])
def health_freshness(conn=Depends(get_conn)):
    """200 when every scheduled job saved data recently, 503 when one has stopped (D21).

    A cron-job.org job calls this hourly and emails Leon on any non-2xx answer.
    Never cached (see cache_headers): an alert must not see an old "ok".
    """
    try:
        newest = queries.latest_runs(conn)
    except Exception as e:  # the database answered badly: also worth an email
        return JSONResponse(status_code=503,
                            content={"status": "error", "detail": type(e).__name__})
    ok, checks = freshness.freshness(dict(newest), datetime.now(timezone.utc))
    return JSONResponse(status_code=200 if ok else 503,
                        content={"status": "ok" if ok else "stale", "checks": checks})


@app.get("/resorts", response_model=list[Resort])
def list_resorts(conn=Depends(get_conn)):
    """Every active resort with its latest snow report, weather and 24 h snowfall, sorted by name."""
    return [Resort.from_row(row) for row in queries.list_resorts(conn)]


@app.get("/resorts/{slug}", response_model=ResortDetail)
def get_resort(slug: str, conn=Depends(get_conn)):
    """One resort's latest report and weather, plus links, hours and the 72 h forecast."""
    row = queries.get_resort(conn, slug)
    if row is None:
        raise HTTPException(status_code=404,
                            detail=f"No active resort with slug '{slug}'")
    forecast = queries.get_forecast(conn, row["id"])
    return ResortDetail.from_row(row, forecast)


@app.get("/resorts/{slug}/history", response_model=ResortHistory)
def get_resort_history(slug: str, conn=Depends(get_conn)):
    """One row per day of this season so far, plus the last 48 h of weather by the hour.

    A hill whose reports are on hold gets its weather only (history.REPORTS_ON_HOLD).
    """
    resort_id = queries.resort_id(conn, slug)
    if resort_id is None:
        raise HTTPException(status_code=404,
                            detail=f"No active resort with slug '{slug}'")
    since = history.season_start(datetime.now(timezone.utc))
    days = queries.history_days(conn, resort_id, since)
    if slug in history.REPORTS_ON_HOLD:
        days = [history.without_report(row) for row in days]
    return {"slug": slug,
            "days": [HistoryDay.from_row(row) for row in days],
            "recent_hours": queries.recent_hours(conn, resort_id)}


def _resort_points() -> list[dict]:
    """Where the resorts are. Gives the connection back before the slow call to ORS, so
    a few drive-time requests can't tie up every connection in the pool."""
    with pool.connection() as conn:
        return queries.resort_points(conn)


def _coord(value: float) -> str:
    """A rounded coordinate written the way the site's JavaScript writes it (43.47, -80.5, 43)."""
    return f"{value:g}"


def _canonical(request: Request, params: dict) -> RedirectResponse | None:
    """Redirect to the one URL for these values, or None if this is it already.

    The CDN caches by the exact URL, and each miss spends one of ORS's free daily calls.
    Without this, unrounded coordinates, reordered or extra parameters would each make
    a new cache entry, and a script could use up the day's quota for everyone.
    """
    query = urlencode(params)
    if request.url.query == query:
        return None
    return RedirectResponse(f"{request.url.path}?{query}", status_code=308)


# A generous box around southern Ontario. Anything outside it is almost certainly a
# typo or a bot, and would only burn the ORS quota.
LAT_RANGE = (41.5, 47.0)
LNG_RANGE = (-84.0, -74.0)


@app.get("/drive-times", response_model=DriveTimes)
def get_drive_times(
    request: Request,
    lat: float = Query(ge=LAT_RANGE[0], le=LAT_RANGE[1], description="Latitude, rounded to 2 decimals"),
    lng: float = Query(ge=LNG_RANGE[0], le=LNG_RANGE[1], description="Longitude, rounded to 2 decimals"),
):
    """Driving time and distance from a point to every active resort (D7).

    The point is rounded to 2 decimals (about 1 km) before anything else sees it,
    and it isn't stored.
    """
    lat, lng = round(lat, 2), round(lng, 2)
    if redirect := _canonical(request, {"lat": _coord(lat), "lng": _coord(lng)}):
        return redirect
    try:
        times = drive_times.drive_times(lat, lng, _resort_points())
    except ors.Unavailable:
        # 502: the problem is upstream. The site falls back to straight-line distance.
        raise HTTPException(status_code=502, detail="Drive times are unavailable right now")
    return {"latitude": lat, "longitude": lng, "resorts": times}


@app.get("/route", response_model=DrivingRoute)
def get_route(
    request: Request,
    lat: float = Query(ge=LAT_RANGE[0], le=LAT_RANGE[1], description="Latitude, rounded to 2 decimals"),
    lng: float = Query(ge=LNG_RANGE[0], le=LNG_RANGE[1], description="Longitude, rounded to 2 decimals"),
    resort: str = Query(max_length=64, description="The resort's slug"),
):
    """The road route by car from a point to one resort, with its time and distance (D25).

    Rounded to 2 decimals (about 1 km) first, like /drive-times, and never stored.
    Traffic isn't considered: ORS times assume normal road speeds.
    """
    lat, lng = round(lat, 2), round(lng, 2)
    if redirect := _canonical(request, {"lat": _coord(lat), "lng": _coord(lng), "resort": resort}):
        return redirect
    point = next((r for r in _resort_points() if r["slug"] == resort), None)
    if point is None:
        raise HTTPException(status_code=404, detail=f"No active resort with slug '{resort}'")
    try:
        route = driving_route.driving_route(lat, lng, point)
    except ors.Unavailable:
        # 502: the problem is upstream. The site still shows the drive time it has.
        raise HTTPException(status_code=502, detail="The route is unavailable right now")
    return {"latitude": lat, "longitude": lng, "slug": resort, **route}
