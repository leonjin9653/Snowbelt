# Architecture

*Last updated December 27, 2026. Collection and storage are running; the API is live on Vercel and frontend slice 1 (map, list, panel) is live on Cloudflare Pages. The real schema lives in `backend/db/schema.sql`. If this page and that file disagree, the file wins.*

## The big picture

The system has three independent parts that only talk to each other through the database:

```
                    ┌───────────────────────────────┐
                    │   1. COLLECTION (scheduled)    │
                    │                                │
  Resort websites ──►  Scraper adapters (1/resort)   │
  Open-Meteo API ───►  Weather fetcher               │
  Webcams (later) ──►  Busyness estimator            │
                    └───────────────┬────────────────┘
                                    │ writes timestamped rows
                                    ▼
                    ┌───────────────────────────────┐
                    │   2. STORAGE                   │
                    │   PostgreSQL                   │
                    │   resorts, snow_reports,       │
                    │   weather, scrape_runs         │
                    └───────────────┬────────────────┘
                                    │ reads
                                    ▼
                    ┌───────────────────────────────┐
                    │   3. SERVING                   │
                    │   Backend API (FastAPI)        │
                    │   GET /resorts,                │
                    │   /resorts/{slug}, /drive-times│
                    └───────────────┬────────────────┘
                                    │ JSON over HTTP
                                    ▼
                    ┌───────────────────────────────┐
                    │   Frontend (React + Leaflet)   │
                    │   map, markers, sidebar        │
                    └───────────────────────────────┘
```

**Why split it this way:** scrapers break often, because resort sites change without warning. If collection is separate from serving, a broken scraper never takes the website down. The site keeps showing the last good data, along with its timestamp.

## 1. Collection

### Scraper adapters

- One adapter per resort, because every site is different.
- Each adapter does two things: **fetch** (get the HTML or JSON) and **parse** (turn it into the common format).
- Every adapter returns the same shape, a `SnowReport` object (see below). Nothing downstream needs to know which resort the data came from.
- The raw response is saved too, so parsers can be fixed and old pages re-parsed. In production, raw pages are kept as GitHub Actions artifacts for 30 days. Longer-term storage is undecided (D13).

```
fetch(resort) -> raw HTML/JSON   ──►   parse(raw) -> SnowReport   ──►   validate   ──►   save
```

### Validation and failure detection

Every scrape is logged in `scrape_runs`, whatever the outcome. A scrape is marked as **failed** or **suspicious** when:

- **Failed:** the request errors or times out, or the parser raises because the page layout changed. For HTTP errors, the error page and the blocking headers are kept as evidence (D15).
- **Suspicious:** the values are implausible, such as a negative depth, more runs open than exist, or a base depth that moved more than 100 cm since the last saved report. The checks and thresholds live in `collectors/validate.py`.

Neither writes a snow report, so bad data never replaces good data. If any resort fails or is suspicious, the script exits non-zero, the GitHub Actions run turns red, and GitHub emails the owner.


### Weather

- Open-Meteo, queried by each resort's latitude and longitude. Free, no API key.
- Decided in D6: an hourly job stores observations, and a job every 6 hours stores a 72-hour forecast snapshot. Each observations run looks back 24 hours to fill gaps left by dropped runs (D15). Re-saving an hour is safe because the insert is an upsert.

### Schedules

| Source | How often | Why |
|---|---|---|
| Snow reports | 3×/day: 7 AM, noon and 4 PM Toronto time | Resorts update about once or twice a day. Polite scraping. |
| Weather observations | Hourly, at :15 | Cheap, and the API allows it |
| Weather forecast | Every 6 hours, at :45 | Keeps forecast history without storing mostly duplicate rows (D6) |
| Webcam busyness (later) | Frequent during operating hours only | See `DECISIONS.md` |

**Scheduler:** cron-job.org (since Dec 27, 2026) calls each workflow's `workflow_dispatch` API on schedule, with a fine-grained GitHub token that can only run Actions on this repo; the jobs themselves run in GitHub Actions (D14, D15). GitHub's own cron is best-effort and dropped many runs, so the workflows no longer have one (D28). If cron-job.org ever stops, the freshness alert below says so, and the "Run workflow" button still works. A workflow never runs twice at once (a `concurrency` group), and the workflows can only read the repo.

**Missed-run alert (D21):** a failing hill turns its run red, and GitHub emails Leon (D15). A run that never starts can't turn red, so a fourth cron-job.org job calls `GET https://snowbelt-api.vercel.app/health/freshness` every hour at :17 and emails on any non-2xx answer. Setup at cron-job.org: Create cronjob → that URL, method GET, every hour at minute 17 → Notifications: "on failure" on, and "after N failures" at 1 or 2 → Save, then "Test run" and check it shows 200. The answer names the job that stopped, for example `"snow_reports": {"age_minutes": 1800, "limit_minutes": 1440, "ok": false}`.

## 2. Storage

PostgreSQL, hosted on Neon (D13). Snow reports and forecast snapshots are kept, never overwritten. Weather observations have one row per resort per hour, refreshed if fetched again. History is the long-term asset.

**Never run `schema.sql` on Neon:** it drops every table. Change the live schema with `ALTER` or `CREATE INDEX`, and update `schema.sql` to match. The file guards itself: it refuses to run on Neon, and on any other database unless the session first runs `SET snowbelt.allow_reset = 'yes';`.

**Database roles:** the collectors write as the owner role. The API connects as `snowbelt_api` (`db/roles.sql`), which can only `SELECT` from `resorts`, `snow_reports` and `weather_observations`, runs read-only, and stops any query after 5 s. A bug or injection in the API can't change or delete data, or read `scrape_runs`.

**Backups:** a daily `pg_dump`, made by a workflow in the private repo `leonjin9653/snowbelt-backups` as the read-only `snowbelt_backup` role, is committed there as `dumps/<year>/snowbelt-<date>.dump`. Its README explains how to restore. Neon's own point-in-time restore covers the last few hours to days on top of that (check the window in the Neon console).

```
resorts
  id, slug, name, latitude, longitude, website_url, report_url,
  adapter_name, pricing_url, hours_text, notes, active

snow_reports                -- one row per successful scrape
  id, resort_id, scraped_at, reported_at (resort's own timestamp if given),
  status (open / closed / unknown),
  base_depth_cm, new_snow_24h_cm, new_snow_7d_cm,
  runs_open, runs_total, lifts_open, lifts_total,
  scrape_run_id

weather_observations
  id, resort_id, fetched_at, valid_at,
  temperature_c, precipitation_mm, snowfall_cm, wind_kmh, is_forecast
  -- unique index weather_obs_one_per_hour: one observation per (resort_id, valid_at);
  -- forecast rows are not limited, so each 6-hour snapshot is kept;
  -- partial index weather_forecast_latest (resort_id, fetched_at DESC) WHERE is_forecast
  -- finds the newest forecast run quickly

scrape_runs                 -- one row per attempt, success or failure
  id, resort_id, source, started_at, finished_at,
  status (success / failed / suspicious), error_message, raw_payload_path
```

**Normalization rules:**

- All depths in **cm**, all temperatures in **°C**, all timestamps in **UTC** (converted to Toronto time only for display).
- Store **counts** (`runs_open`, `runs_total`), not percentages. A percentage can always be computed from counts, but not the reverse.
- A field the resort doesn't report is **NULL**, never 0. Zero snow and unknown snow mean different things.

## 3. Serving

### Backend API (FastAPI)

| Endpoint | Returns | Status |
|---|---|---|
| `GET /health` | `{"status": "ok"}` | Built |
| `GET /health/freshness` | The missed-run alert (D21). For each scheduled job, the newest saved row's time, its age and its limit (observations 3 h, forecast 13 h, snow reports 24 h). 200 when all are within their limits; 503 with `"status": "stale"` when one isn't, or has no rows at all, and 503 `"error"` when the query fails. GET and HEAD, never cached | Built |
| `GET /resorts` | All active resorts, each with `latest_report` and `weather` (the newest past hour), or `null` if there's none yet, plus `snowfall_24h_cm` (the sum of the past 24 hourly observations; `null` when fewer than 20 hours have one, `0` when none fell). Extra query strings redirect to the plain address, and another site's origin gets 403 (D28). Hills on hold (D10, D27) always have `latest_report: null` | Built |
| `GET /resorts/{slug}` | Everything above, plus links, hours, notes `forecast` (the newest forecast run's next 72 h) and `forecast_fetched_at`; 404 for an unknown or inactive slug | Built |
| `GET /drive-times?lat=&lng=` | Driving time and road distance from a point to every active resort, from OpenRouteService's matrix API at `api.heigit.org` (D7). The point is rounded to 2 decimals (~1 km) and never stored; points outside a southern Ontario box get 422; an ORS failure is 502, and the site falls back to straight-line km. Cached on the CDN for a day per rounded point, because the free plan allows 500 matrix requests | Built |
| `GET /resorts/{slug}/history` | One row per Toronto day of the season (status, base, runs, lifts, snowfall), plus the last 48 h of weather by the hour | Built |

The `/resorts` responses carry `Cache-Control: public, max-age=0, s-maxage=300, stale-while-revalidate=600`: Vercel's CDN reuses a response for 5 minutes and may serve it up to 10 minutes stale while it refreshes, so the database sees at most a few queries per resort per 5 minutes however many people visit. The data changes hourly at most. Errors and `/health` are `no-store`. The API keeps a small pool of connections and checks each one before use, because Neon closes idle connections while Vercel keeps a function frozen between requests.
| `GET /rankings?lat=&lon=&weights=` | Personalized ranking | After MVP |

### Frontend

- React (built with Vite), with react-leaflet for the map and CARTO Positron tiles (free key in `VITE_CARTO_KEY`, D19). The design system is in D19.
- **Main screen:** designed for the day-tripper (D4). A list of all 12 resorts beside the map leads with open/closed status, runs open, the temperature and new snow. Selecting a resort, on the map or in the list, opens a detail panel with the forecast lower down. The address carries `?resort=slug`.
- **Data flow:** `App.jsx` fetches `/resorts` once, and again on return to the tab if the data is more than 15 min old. The panel fetches `/resorts/{slug}`. Formatting, sorting, staleness and forecast summaries are plain functions in `src/lib/`, tested with Vitest. A snow report counts as out of date after 36 h without a fresh read, or when the resort's own page date is before yesterday; weather counts as old after 2 h. Out-of-date reports get an outlined "Report out of date" sign and aren't sorted as open.
- **Distance from the user (D7):** nothing is asked until the user taps "Use my location". The browser rounds the point to about 1 km and shows straight-line km at once (`src/lib/distance.js`), then swaps in drive times from `/drive-times`, so the ORS key never reaches the browser. The list keeps open resorts first, then sorts nearest first. If location is refused or the call fails, it says so and keeps the straight-line km or the A–Z order.
- Weather overlays (later): radar or precipitation tile layers from a free provider. Check current terms before choosing one.

## Hosting (all free tiers)

| Part | Choice | Note |
|---|---|---|
| Database | Neon (D13) | Running |
| Scheduled jobs | GitHub Actions, triggered by cron-job.org (D14) | Running: three jobs at cron-job.org (scrape, observations, forecast), times in UTC. A fourth job calls `/health/freshness` every hour and emails Leon when it fails. The token expires in May 2027; renew it before then |
| Backend | Vercel function, Hobby plan, region `cle1` (D14) | Live at https://snowbelt-api.vercel.app (project `snowbelt-api`, root `backend/`). Every push to `main` redeploys. `DATABASE_URL` is a Vercel secret; `CORS_ORIGINS` lists snowbeltski.com, www, snowbelt.pages.dev and localhost |
| Frontend | Cloudflare Pages (D14) | Live at https://snowbelt.pages.dev (project `snowbelt`, root `frontend/`, Node 22 from `.nvmrc`). `VITE_API_URL` and the production `VITE_CARTO_KEY` are set in Pages. snowbeltski.com and www are attached; DNS is on Cloudflare (registration stays at Namecheap) |

Check current free-tier terms before committing, because these change often.

## Repo layout

```
/
├── CLAUDE.md
├── docs/            PRODUCT.md, ARCHITECTURE.md, ROADMAP.md, DECISIONS.md, data-audit.md
├── backend/
│   ├── app/         main.py (routes, CORS), queries.py (SQL), models.py (response models), database.py (connection pool)
│   ├── collectors/  adapters/ (one file per resort), weather.py, snow_report.py, db.py, run_*.py, raw_store.py, validate.py, timeutil.py
│   ├── db/          schema.sql, seed.sql
│   └── tests/       parser tests using saved pages, plus validation and runner tests
├── frontend/
│   ├── public/      logo, favicon and app icons, link preview image
│   └── src/         App.jsx, api.js, components/ (ResortMap, SnowLayer, ResortList, ResortPanel, Loading, Sign),
│                    lib/ (format, mapLabels, flakes, hooks, plus *.test.js), styles/ (tokens.css, app.css)
└── .github/workflows/  scheduled scrape and weather jobs, tests on every push
```

**Testing approach:** save a real copy of each resort's report page in `tests/fixtures/` and test the parser against it. Tests never touch live sites. When a site changes its layout, save the new page as a fixture and update the parser against it.
