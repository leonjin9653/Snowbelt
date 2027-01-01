# Plan: resort pages at `/resorts/<slug>` (approved Dec 29, 2026)

## Context
Leon's brief (`BRIEF.md`, Dec 28) asks for one page per resort, so each hill can be found through Google. The side panel on the map stays the quick view.

The page must not repeat the panel:
- **The panel answers "what's it like today?"**
- **The page answers "should I plan a trip here, and how?"** It does that with things only snowbelt has: our collected history, the full forecast, how to get there, what the hill offers, and the hills nearby.

Everything has to be legally clean: facts in our own words, links to the resort's material instead of copies, credit for every data licence, and no claim to be official.

Leon's answers (Dec 29):
- **Build:** a script after `vite build`. No new library.
- **Facts:** stored in `frontend/src/data/resortFacts.js`. The panel reads the same file. This changes D5.
- **Cities:** Toronto, Mississauga, Hamilton, Kitchener-Waterloo, London, Barrie and Oshawa. Only those within about 2.5 h of a hill show on its page.
- **What the page adds beyond the panel:** a season-so-far chart, an open-day record, an hour-by-hour forecast with a facts-only note, a side-by-side comparison of nearby hills, "what changed since yesterday", and a surface guess (freeze-thaw).
- **The forecast note states facts only**, such as "8 cm expected overnight, then clearing". It never says "best", because ranking is Leon's to write.

**Timing:** started Dec 29 (Blue Mountain is blocked, D10). One branch per step. Check the current branch before each commit.

**Leon's answers for step 1 (Dec 29):**
- **Desktop:** two columns, each its own block and about the same height (Today, Weather and Nearby hills left; Getting there, hours, about and links right; rearranged Dec 29). One column on phones.
- **Header:** the sky with the aurora (Leon asked for it back after the first look).
- **Hour by hour:** one fold-out per day.
- **Descriptions:** Claude drafts 1–2 factual sentences per hill with sources in `resortFacts.js`; Leon checks them. Blue Mountain and Horseshoe get only their area line (D10, D27). Sir Sam's has none until a source is found.
- **Trail map and webcam links:** step 3, with the facts.
- **Held hills:** a neutral note on their page and the map panel, linking to the resort's report.
- **The forecast note** is in step 1.
- **After the Impeccable review (Dec 29)**, Leon chose the must-fix and should-fix items:
  - A hill on hold never shows its old report as today's: Horseshoe says "Last report: Open, Dec 29" with the numbers greyed, and "Report paused" in nearby lists. Blue Mountain says "Report on their site".
  - "Reported new snow" is the resort's figure; "Snowfall" is Open-Meteo's.
  - Phones show Today, Nearby hills, then Weather. Desktop keeps one block per column.
  - The description is under "About", in the right block.
  - The page reloads its data when the tab comes back after 15 minutes.

## How the pages work
- **The template:** `frontend/resort.html` is a second Vite entry. It gets its own small bundle with no Leaflet. The `themeBeforePaint` plugin in `vite.config.js` already runs on every HTML entry, so the day and night themes work with no flash.
- **The pre-render:** `vite build --ssr src/pages/render.jsx` builds a node module that uses `react-dom/server`. Then `scripts/build-pages.mjs` (about 100 lines) runs. For each resort in `resortFacts.js` it:
  - renders the lasting parts to HTML
  - writes `dist/resorts/<slug>.html` with its own title, description, canonical link, link preview text and breadcrumb JSON-LD
  - also writes `sitemap.xml` and `404.html`
- **Live data in the browser:** `hydrateRoot` takes over the page and loads today's conditions, the forecast, the history and the nearby hills' conditions. The live sections keep their space while loading. If loading fails, "Try again" shows. Today's conditions are never built into the page.
- **Build command:** `npm run build` becomes `vite build && vite build --ssr … && node scripts/build-pages.mjs`. Cloudflare Pages serves `resorts/horseshoe.html` at `/resorts/horseshoe`.
- **Keeping the facts and the database in step:** `resortFacts.js` holds slug, name, area, coordinates and the typed-in facts. A test checks its slugs, names and coordinates against `backend/db/seed.sql`.

## Page layout, top to bottom
1. **Sky header** using `SkyHeader` and `SnowyName`:
   - breadcrumb: Home › Resorts › Name
   - buttons: "See it on the map" (`/?resort=slug`) and the light/dark switch
   - no fog, no aurora, no words-to-snow change
2. **Today:**
   - status, new snow, base, runs and lifts, with the source and update time
   - **since yesterday**
   - **surface guess**, labelled "Our estimate from the weather", with its reason
3. **Weather:**
   - now, and the next 3 days
   - **hour by hour** for 72 h
   - the facts-only note
4. **Getting there:**
   - the city table, built into the page
   - replaced by the visitor's own drive time after "Use my location" (never asked on load)
   - a directions link with no visitor location in it
   - "Estimates without traffic", plus the OSM and ORS credits
5. **Hours and good to know:**
   - hours with "Checked on <date>"
   - night skiing, terrain park, tubing, rentals and lessons
   - prices are a link only
6. **Season so far:**
   - a plain SVG chart (depth only on open days, gaps and partial days marked), plus a table
   - "Since <date>"
   - the **open-day record**
   - hidden until there are 7 days of data
7. **Nearby hills:** the 3 nearest, side by side with today's status, new snow, base and distance, each linked.
8. **Official links:** website, snow report, tickets, trail map, webcams. Links only.
9. **Footer:** "snowbelt isn't affiliated with <resort>. Conditions change, so check with the resort before you drive.", the data credits, and a link to all resort pages.

Leon's own review of each hill comes later, and there's no placeholder for it.

## How the page fits with the sidebar
- **Panel:** a "Full page" link under the name ("Season, hour-by-hour forecast, getting there"). Its hours come from `resortFacts.js`.
- **List:** an "All resort pages" link at the bottom of the sidebar list, to an anchored list in the site footer.
- **Page:** "See it on the map" opens the map with that panel open. The logo goes home.
- **Phone:** the page is ordinary scrolling. The map's sheet keeps the "Full page" link.

## Legal and policy rules
- **Copyright:**
  - facts written in our own words, each checked against its source so no wording is copied
  - no trail map images, photos, webcam pictures or logos, and no redrawn run maps; link to them instead
- **Trademarks:** names are used only to identify the hill. No logos, no "official". The non-affiliation line is on every page.
- **Data licences:**
  - Open-Meteo CC BY 4.0 credit wherever weather shows
  - "© OpenStreetMap contributors" beside drive times and routes
  - OpenRouteService credit
- **Saved city drive times:** read the ORS terms before step 4, and ask Leon if they're unclear.
- **Resort website terms:** ✅ Leon read them all on Dec 29. Each allows this use or has no policy on it, except Blue Mountain (D10) and Horseshoe (D27).
- **Google:**
  - `noindex` and out of the sitemap until a hill's section 5 is checked
  - breadcrumb structured data only
  - cities only if within 2.5 h
- **Accuracy:** source and update time on live data, "Checked on" dates, and the estimates labelled as ours.
- **Privacy:** location only on a button press, rounded to about 1 km and never stored. Nothing personal goes in links. Cloudflare Web Analytics is on for now (D28).

## Build order (one branch per step)
1. **Pages with live data** (sections 1–3 without since-yesterday and surface, plus 7–9, and the sidebar links):
   - move `Fact`, `Forecast`, `Source`, `ErrorNote` and `Trip` from `components/ResortPanel.jsx` to `components/resort/`
   - move `LOCATION_NOTES` into `lib/locationNotes.js`
   - new: `pages/ResortPage.jsx`, `pages/render.jsx`, `pages/resortPage.jsx`, `scripts/build-pages.mjs`, `lib/nearby.js`, `lib/forecastNote.js`
2. **Being found:** titles, descriptions, canonical links, link previews, `sitemap.xml`, `public/robots.txt`, `404.html`, breadcrumb JSON-LD, `noindex` until checked.
   - **Built Dec 29** in `src/pages/head.js`. A hill opens to search engines when `checkedOn: '<date>'` is added to it in `resortFacts.js`; `/resorts` opens with the first one.
   - The hills whose report snowbelt doesn't show (Blue Mountain, Horseshoe, Batawa, Sir Sam's) get a title and description that promise only the weather.
3. **Hours and good to know:** Claude drafts the facts with sources, Leon checks them all, the panel reads the file, and D5 is updated.
   - **Drafted Dec 29** for the 10 hills not on hold. Hours show only on the dates a hill posted them for (D29): Lakeridge, Sir Sam's and Snow Valley so far. The others link to their hours page.
   - **Revisit in early January:** Moonstone and Dagmar (only holiday hours were posted), Batawa and Brimacombe (not open yet), Boler (its hours page looks like last season's).
4. **Getting there:** check the ORS terms first. A script saves the city drive times, run by hand. The swap to the visitor's own time doesn't make the page jump, and screen readers are told (`aria-live`).
   - **Minimap (Leon, Dec 29):** once the visitor turns on their location, a small map shows their road route to the hill, like the main map's route (D25). Plan it at step 4. The pages don't load Leaflet today, so the likely shape is to load it only after "Use my location" is pressed, keeping the page fast for everyone else.
   - **Built Dec 29**, in `components/resort/GettingThere.jsx`:
     - **ORS terms** (account.heigit.org/info/tos, read Dec 29): results are CC BY-SA 4.0, with credit required. Nothing forbids saving them. The credit is under the drive times, and on the main map's credit line while location is on.
     - **City times:** `frontend/scripts/city-drive-times.mjs` asks snowbelt's own `/drive-times`, so it needs no ORS key, and saves `src/data/cityDriveTimes.json`. Rerun it when a hill is added or moved.
     - **Minimap:** zooms and moves (Leon). On touch screens that takes two fingers, so one finger still scrolls the page. Leaflet loads only once there's a route to draw.
     - **Directions link:** finds the hill by name, not by its pin, which can sit on the slopes. All 12 were opened on Dec 29 and led to the right hill.
5. **History:**
   - `GET /resorts/{slug}/history`: one row per Toronto day (last status, base, runs, lifts, snowfall total, partial flag), plus the last 48 h of hourly observations
   - read-only SQL that Claude writes and explains
   - cached like `/resorts`, with tests
   - frontend `lib/history.js` (open-day record, since yesterday, chart scaling with gaps, surface rule), with tests
   - **Built Dec 30**, in `backend/app/history.py`, `queries.py`, `frontend/src/lib/history.js` and `components/resort/SeasonChart.jsx`:
     - **A day is open if any report that day said open**, with the most runs and lifts seen. The plan's "last status" was wrong for real data: the evening report can say 0 lifts after a normal day (Moonstone, Dec 28).
     - **Reports the resort dated 2+ days earlier are left out**, as on the map (Snow Valley, Dec 22–25).
     - **The season starts August 1.** The section shows once a hill has 7 days of reports.
     - **Hills on hold show no history**, no since-yesterday and no surface guess (D10, D27). The endpoint returns only their weather.
     - **The surface guess** is only for a hill reported open. Rules, from the last 48 h: shown as 1 °C or more now is soft, or "Starting to soften" in the first hour after a freeze (D29); 2+ hours at 1 °C or more and colder now is firm, softened by the snow since (1 cm a little, 5 cm new snow); no thaw is fresh (5 cm+) or packed.
6. **Record it:** a new decision, D5 updated, ROADMAP, ARCHITECTURE. D23 (the redesign) is still missing from DECISIONS; add it during design step 8.

## Verification (every step)
- `npm test`, `npm run lint` and `npm run build`. Backend `uv run pytest` and a real call for step 5.
- **JavaScript off:** `curl` a built page and check the lasting content is in the HTML.
- **Real 404:** `/resorts/nope` on the Cloudflare preview returns a 404. `sitemap.xml` and the JSON-LD parse.
- **Two kinds of hill:** Horseshoe and a hill with no report, by day and night, at 390 px and 1280 px.
- **The map still works:** `/?resort=horseshoe`, and the "Full page" round trip.
- **Browser checks** with `cdp_check.mjs` scenarios: no console errors, a stable layout, "Try again" when the API is down, and the city table kept when location is denied.
- **Copy check:** compare each fact's wording with its source before Leon's review.
