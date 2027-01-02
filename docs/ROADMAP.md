# Roadmap

*Last updated: December 29, 2026. The original target (Nov 30, 2026) was missed. New target: a deployed public MVP by **January 11, 2027** (see D12 in `DECISIONS.md`).*

## Guiding rules

- Build one thin slice that works end to end before going wide: one resort, scraped → stored → served → shown on the map.
- Ship something deployed and public early. A live link on a resume beats a polished local project.
- Each phase ends with something that works.
- Midterms and coursework come first. Each week has a "minimum" so a bad week doesn't derail the plan.

---

## Phase 0: Foundations (~~Oct 29 – Nov 4~~, minimum done)

- [x] Make the foundation decisions in `DECISIONS.md` (D1–D4)
- [x] Create the GitHub repo, add these docs, set up the folder structure
- [x] Data audit for all 12 resorts, off-season pass (`docs/data-audit.md`). In-season re-check still to do, see its checklist.
- [ ] Build the resort seed file: name, coordinates, URLs, pricing link (all 12 in `backend/db/seed.sql`, D17; hours moved to `resortFacts.js`, D5)
- [x] Open-Meteo script: fetch weather with Python (`collectors/weather.py`, runs for every active resort)

**Minimum:** repo exists, audit done for the 3 resorts you'll scrape first.

## Who does what

**Leon** writes the ranking. Until Jan 11, Claude also writes the SQL (D22), and live database changes run only after Leon okays each statement. He also saves in-season fixture pages, checks seed data, creates accounts and secrets, and writes the resume bullet. **Claude** builds `validate.py`, raw payload saving, adapters, workflows, the FastAPI glue, the React frontend, tests and the README draft, one reviewable change at a time. **Leon decides** which extra adapters to add, and the validation thresholds.

**Cut order if behind (D22):** Blue Mountain adapter → resort pages (they can ship right after Jan 11). **Never cut:** scheduled collection, open-day fixtures, drive times, the design session and its build (including the phone bottom sheet), the missed-run alert, README and resume bullet.

**Order from Dec 29 (D22, changed by D26):** open-day fixtures → drive times (simple UI first) → frontend design session and redesign build → Glen Eden, Dagmar, Boler, Lakeridge, Chicopee and Brimacombe adapters → missed-run alert → ~~Blue Mountain~~ (blocked by its terms, D10) → resort pages → design follow-ups → README.

## Week 1: Collection running in production (Dec 22 – Dec 28)

Hills are open, so scheduled collection moves up from the last phase to this week.

- [x] Postgres schema written by hand; `SnowReport` format; `scrape_runs` logging; weather fetcher writing to the DB
- [x] Cleanups: `.env.example`, stale `readme` line in `backend/pyproject.toml`
- [x] Save raw payloads and set `scrape_runs.raw_payload_path`
- [x] Validation (`collectors/validate.py`, marks runs `suspicious` and skips the insert)
- [x] Save December fixtures for Moonstone, Horseshoe and Snow Valley (all closed that day; the open-day tests edit a closed page)
- [x] Horseshoe and Snow Valley adapters (3 of 3); `run_scrape.py` loops over adapters with a delay
- [x] Seed rows for Horseshoe and Snow Valley, with pricing URLs
- [x] D13: hosted DB, decided: Neon
- [x] Hosted DB set up on Neon; GitHub Actions cron: scrape 3×/day, weather hourly, forecast every 6 h

**Exit:** 3 resorts scraping on a schedule into the hosted DB; tests green.

## Week 2: API and frontend start (Dec 29 – Jan 4)

- [x] FastAPI app with `GET /resorts` (resort info only)
- [x] Collection fixes (D15): 24 h weather backfill, keep the error page on HTTP errors, red workflow runs on any failure
- [x] Leon: SQL for the latest report, latest observation and current forecast per resort, plus the detail query (final fixes by Claude, in `app/queries.py`); `snow_reports (resort_id, scraped_at DESC)` index
- [x] `GET /resorts` returns joined data (latest report and weather); `GET /resorts/{slug}` adds the forecast; 404 for unknown slugs; CORS
- [x] D4 (main screen user): day-tripper. D7 (distance): driving time via OpenRouteService, straight-line fallback
- [x] Moonstone parser: raise an error when the page layout changes (it used to return an empty report, logged as a success)
- [x] QA pass over the whole codebase, and its fixes (D18): wrong "Opening soon" status, decimal snow amounts, 0/0 on missing tables, per-resort transactions, 48 h depth baseline, count limits, inactive resorts skipped
- [ ] Save real open-day pages as fixtures once each of the 3 resorts opens, and check the parsers against them
- [x] Seed rows for the other 9 resorts, so all 12 show on the map with weather (D17). Claude drafts them; Leon checks the coordinates and runs them on Neon
- [x] Rename Snow App to snowbelt (D16), right before starting the frontend
- [x] Frontend design plan (D19)
- [x] Frontend slice 1: Vite + React + Leaflet; sign markers, resort list, detail panel, falling snow, loading screen (placeholder art)
- [x] Leon: `snowfall_24h_cm` in the list query (branch `api-snowfall-24h`); Claude adds it to the model and tests
- [x] Leon: free CARTO dev key, restricted to localhost, in `frontend/.env.local` (the production key is a Week 3 item)
- [x] Logo and icons: map pin in the header, favicon, home screen icons, link preview image (D19)
- [x] Loading screen art: the snowman on a snowboard, drawn in code (Dec 30). Replaces the two planned PNGs
- [x] Drive times (D7): `GET /drive-times` via OpenRouteService (`ORS_API_KEY`), a "Use my location" button, straight-line km fallback, list sorted by drive time. Simple UI first; the design session redoes it
- [ ] Frontend design session with Impeccable (D22): rounds of options until Leon is happy, then the redesign build across the site, including the phone bottom sheet. Recorded in D19 or a new D23
- [x] Glen Eden and Dagmar adapters (D22), plus Boler, Lakeridge, Chicopee and Brimacombe (D26, Dec 29). Batawa and Sir Sam's skipped: re-check mid-January

**Exit:** both endpoints return real joined data; the map shows markers locally.

## Week 3: Finish, deploy, ship (Jan 5 – Jan 11)

- [x] Sidebar with conditions, weather, "last updated" and closed / no-report states (in slice 1, D19)
- [ ] Resort pages at `/resorts/<slug>` (second to cut), built by a script after `vite build` with the facts in `frontend/src/data/resortFacts.js` (plan: `docs/plans/resort-pages.md`)
  - [x] Step 1: pages with live data, `/resorts` list, links from the map (Dec 29)
  - [x] Step 2: being found: titles, canonical links, link previews, sitemap, robots.txt, a real 404 (Dec 29). Each hill stays `noindex` until Leon checks its facts and sets `checkedOn`
  - [ ] Step 3: hours and good to know. Built and drafted from the resorts' sites (Dec 29); Leon checks each hill, then sets its `checkedOn`
  - [x] Step 4: getting there. City drive times, the visitor's own drive and a minimap (Dec 29)
  - [x] Step 5: season so far: history endpoint, season chart, open-day record, since yesterday, snow surface guess (Dec 30)
  - [ ] Step 6: record it
- [x] Resort terms read (Leon, Dec 29): allowed or silent, except Blue Mountain (D10) and Horseshoe (D27)
- [ ] Recheck posted hours (D29): Moonstone by Jan 7 (they post a week at a time); Lakeridge and Boler before Jan 30; Brimacombe before Family Day; Chicopee and Glen Eden on their opening day; Snow Valley before March Break
- [x] A friend's phone review (D30, Jan 1): location asked for once, a legend for the dots, and a privacy page
- [ ] When Web Analytics is turned off, or any service is added or dropped, change `/privacy` and its date too (D30)
- [ ] Design follow-ups: whatever the design session deferred, plus an Impeccable audit of the live site
- [x] Production CARTO key, restricted to snowbeltski.com, www and snowbelt.pages.dev (Leon). Still to read: CARTO's basemap terms
- [x] D14: Vercel (backend), Cloudflare Pages (frontend), cron-job.org triggering `workflow_dispatch` (scheduler). Render dropped (free hours shared with the to-do app); Koyeb dropped (free tier closed)
- [x] Deploy backend and frontend at snowbeltski.com, and add the URL to the User-Agents in `collectors/identity.py` (Dec 27). API on Vercel, site on Cloudflare Pages at snowbeltski.com and www
- [ ] Snow Valley: if the 403s continue, decide between a non-data-centre IP and asking them to allowlist us (D15)
- [x] Scheduler: cron-job.org triggers the scrape and weather workflows; GitHub cron turned off with `EXTERNAL_SCHEDULER=true` (Dec 27); its leftover settings removed on Dec 31 (D28)
- [x] Missed-run alert (D21): `GET /health/freshness` returns 503 when observations are over 3 h old, the forecast over 13 h or scrapes over 24 h; a 4th cron-job.org job checks it hourly (Leon sets up the job)
- [ ] README with screenshots, architecture diagram and live link
- [ ] Resume bullet
- [ ] Blue Mountain adapter: **blocked**, because its terms forbid bots and scraping (D10, Dec 29). Built and reverted; waiting on Leon's permission request
- [ ] Horseshoe: **on hold**, because its terms allow personal, non-commercial use only (D27, Dec 29). Taken out of the scrape list; waiting on Leon's permission request

**Exit:** public URL live with all 12 resorts on the map, scheduled jobs running, README done. **This is the January deliverable.**

---

## After the MVP (in-season)

Hills are opening now, so Phase 5 overlaps the MVP work above: in-season pages may break parsers while the API and frontend are still being built.

| When | Phase | Notes |
|---|---|---|
| December – January (hills open) | **Phase 5: Fix and collect** | Scrapers will hit real in-season pages for the first time. Expect fixes. Keep data flowing every day. |
| January | **Phase 6: Ranking v1** | Design it once you've seen real data. Deterministic, explainable, user-adjustable weights. |
| January – February | **Phase 7: Map overlays** | Temperature and precipitation layers; a radar layer (e.g. RainViewer, check its terms) |
| After MVP | **Powder days and events** | A powder-day badge from a fixed forecast rule; special events as hand-kept rows (D19) |
| February | **Phase 8: Busyness estimation** | Webcam computer vision. Start with 1–2 cameras that clearly show a lift line. |
| Late season | **Phase 9: History and trends** | Charts from collected data |
| Next season | **Phase 10: Predictions** | Needs a full season of history |
| Only if traffic | **Phase 11: Community** | Accounts, photos, reviews, moderation |

## Resume milestones

- **Jan 11:** "Built and deployed a full-stack web app (Python/FastAPI, PostgreSQL, React) aggregating live conditions for 12 Ontario ski resorts via scheduled scrapers and a weather API." (Adjust to what's actually true.)
- **Later:** add the ranking algorithm, the computer vision busyness estimates, and real usage numbers.
