# Data Audit

*Done October 29, 2026, off-season. Every resort was closed, so most pages showed "closed" states or values left over from last season. Fields and page structure were checked; real in-season values were not.*

*Updated December 24, 2026 with what building the Moonstone, Horseshoe and Snow Valley adapters showed, and **December 29, 2026** with an in-season check of the other 9 (one request per page) and six more adapters (D26), plus a fresh look at Blue Mountain's feed for its adapter (D10).*

**How it was checked:** each report page was loaded in a browser, and its visible content was compared with the raw HTML the server sends (before JavaScript runs). If the numbers are in the raw HTML, the page is **static**: a plain HTTP request plus an HTML parser is enough. If they only appear after JavaScript runs, the page is **JS-loaded**, and the data comes from a separate request (often a JSON feed).

---

## Summary

| Resort | Report URL | Page type | Snow depth? | Webcams | Lift-line cam? | `robots.txt` |
|---|---|---|---|---|---|---|
| Blue Mountain | [mountain-report](https://www.bluemountain.ca/mountain/mountain-report) | **JS-loaded, JSON feed** | Yes (cm + in) | 8 YouTube + 2 Skaping | Check names | Allowed |
| Mount St. Louis Moonstone | [status](https://www.mountstlouis.com/status/) | Static | Yes (base) | 8 (still image + YouTube each) | **Likely** (lift base cams) | Allowed |
| Horseshoe | [ski-report-trails](https://horseshoeresort.com/ski-report-trails/) | Static | Yes (base) | 5 YouTube | **Likely** (Copeland Express chairlift) | Allowed |
| Snow Valley | [weather-webcams](https://www.skisnowvalley.com/plan/weather-webcams/) | Static (+ print page) | Yes (base, cm) | 4 | **Likely** (Wide Load chair) | Allowed |
| Chicopee | [activity-report](https://www.chicopee.ca/activity-report) | Static (Nuxt, server-rendered) | Yes (average base, cm) | None found | — | **No real file** |
| Boler | [trailmap](https://www.bolermountain.com/trailmap/) | Static | Yes (base, cm) | 2 Google Nest live | Check | Allowed, crawl-delay 10 |
| Glen Eden | [slope-conditions](https://gleneden.on.ca/at-glen-eden/slope-conditions/) | Static | Yes (base, cm) | 2 live streams (off for season) | Possible (bottom of runs) | Allowed |
| Lakeridge | [trail-status](https://ski-lakeridge.com/skiing-snowboarding/trail-status/) | Static | Yes (average base, cm) | None found | — | Allowed, crawl-delay 10 |
| Dagmar | [trailmap](https://www.skidagmar.com/trailmap/) | Static | Yes (base, cm) | None found | — | Allowed |
| Batawa | [homepage](https://www.batawaskihill.com/) | Squarespace, prose posts + status image | **No** | None found | — | Allowed for normal pages |
| Sir Sam's | [winter/conditions](https://www.sirsams.ca/winter/conditions) | Wix (JS-loaded, nothing in the HTML) | Unknown | None found | — | Allowed |
| Brimacombe | [snow-conditions-and-trails](https://brimacombe.ca/at-the-brim/snow-conditions-and-trails/) | Static | **No** (snow type only) | None found | — | Allowed |

**Totals (Dec 29):** 9 static pages (all with adapters), 1 JSON feed (Blue Mountain, with an adapter), 2 without usable data (Batawa, Sir Sam's). 9 of 12 show a snow depth. 6 resorts have webcams, and 3–4 have a camera likely aimed at a lift.

---

## Per-resort notes

### Blue Mountain
- **Adapter built** (`blue_mountain.py`, Dec 29), under D10's ground rules.
- **Data source:** the page loads its data from a JSON feed run by a third party (MTNPowder / MTNfeed), not from the HTML. **Using that feed directly is a terms-of-use question:** it's not a published public API. Decided in D10.
- **How the feed is reached (checked Dec 29):** the page sets `liftsAndTrailsConfig` with `resortPath: "blue-mountain"`. The widget loads the public config `https://v4.mtnfeed.com/resorts/blue-mountain.json` (it holds `bearerToken` and `resortIds: [3]`), then calls `https://mtnpowder.com/feed/v3.json?bearer_token=…&resortId[]=3`. The token is no longer in Blue Mountain's own page, as it was in October. The feed's reply doesn't contain the token.
- **robots.txt (Dec 29):** bluemountain.ca blocks only `/sitecore`, v4.mtnfeed.com blocks nothing, mtnpowder.com blocks only summer pages.
- **Fields the adapter reads:** `SnowReport.TotalOpenTrails/TotalTrails` minus the park trails (`TotalOpenParkTrails/TotalParkTrails`), `TotalOpenLifts/TotalLifts`, `BaseArea.BaseCm`, `AllMountain.Last24HoursCm` and `Last7DaysCm`, and the date of `SnowReport.LastUpdate`. Missing values come as `"--"`. `OperatingStatus` already said "Open" on Dec 29, three days before opening day, so status comes from the trail list instead.
- **Fields in the feed** (richest of all 12): base depth by area (base / mid-mountain), new snow over 24h / 48h / 72h / 7 days, season total, storm total, trails and lifts open vs. total, trails by difficulty, trails making snow, groomed trails, terrain acres open, night trails, parks. Every snow value is given in **both cm and inches**.
- **Webcams:** 8 embedded YouTube streams (true video) plus 2 Skaping cams (village, mountain top), which are periodic panoramic stills. Camera names weren't readable from the embeds: check them by eye.

### Mount St. Louis Moonstone
- **Adapter built** (`moonstone.py`). It reads status, base, slopes and lifts. It doesn't read 24h natural snow: the December page (closed) showed "no" rather than a number. Check whether it shows cm once the hill is open.
- **Fields:** status (Today: Closed), base, natural snow in last 24h, snowmaking in last 24h, slopes open (0/37), parks open (0/5), lifts open (0/12), features open.
- **Webcams (8):** Elfie Huter Express Top, **Elfie Huter Express Base**, Adventure Top, Moonstone Base, **MSLM Base**, The JunkYard, Beginner Area, Josl Huter Express. Each has a refreshing still image on the resort's server *and* a YouTube link (likely a live stream). **Strongest candidate for the tracking feature.**
- Site also calls a leaderboard API (`api.mountstlouis.com`), which isn't needed.

### Horseshoe
- **Adapter built** (`horseshoe.py`). A run or lift counts as open if it's open in either the day or night session. Terrain parks aren't counted as runs.
- **Fields:** last-updated date, current weather, snowfall past 24h (cm), alpine hours, base depth, and per-run status for **both day and night sessions** (9:00–4:30 and 3:30–9:00). Nordic trails listed separately.
- **Webcams (5, YouTube):** Eye in the Sky, hill base cam, **Copeland Express chairlift**, beach, tubing park.

### Snow Valley
- **Adapter built** (`snow_valley.py`), using the print version of the report.
- **Bot protection:** the site is behind Cloudflare and returned a 403 to a GitHub runner in December, while the same request worked from a home connection. See D15.
- **Fields:** report date, operating day, new snow (cm), base depth (cm), snow surface, runs open (0/21), lifts open (0/8), tubing zones, special events, and a daily note.
- Has a **print version** of the report (`/weather-webcams/print/`), which has the same data in much simpler HTML.
- **Webcams (4):** **Wide Load Chair**, Tube Park, Adventure Learning Centre, Tube Summit. They open in popups. At least one is a YouTube live stream.

### Chicopee
- **Adapter built** (`chicopee.py`, Dec 29). The server renders the report into a `.snow-report` block, so no headless browser is needed. On Dec 29 the report was still last season's (dated Apr 6, 2026); the adapter keeps that date, so the map shows it as out of date. Terms of use (sales only) read Dec 29.
- **Fields:** status, date and time, surface conditions, lifts open (0/5), trails open (0/13), freestyle park, average base (cm), snowmaking in last 24h (Yes/No), natural snow (cm), and per-lift status.
- `/robots.txt` returns a web page instead of a robots file, so there are no stated rules. Read the terms of use.
- Note: the report says "0 / 5" lifts but lists 6 lifts. Small inconsistencies like this are normal.

### Boler Mountain
- **Adapter built** (`boler.py`, Dec 29). The report is on `/trailmap/`: "Trails Open - X/Y", "Lifts Open - X/Y", every trail and lift, and a Snow Conditions table (base, new snow). The homepage repeats the counts and hides the depth. No report date.
- **Webcams (2):** Google Nest live-video embeds. True video. Nest embeds may be harder to capture programmatically than YouTube.

### Glen Eden
- **Adapter built** (`glen_eden.py`, Dec 29). It reads the header status box: the resort's own open counts ("Open: X lifts / Y runs"), base, new snow, and every run and lift. The box's date is the page build time, not a report date.
- **Fields:** surface (e.g. Machine Groomed Granular), base depth (cm), new snow last 24h (**Yes/No, not cm**), snowmaking last 24h (Yes/No), runs and lifts by area.
- **Stale data:** base depth still reads **40 cm** while the hill is closed for the season.
- **Webcams (2 live streams, off for the season):** West Lodge (looks west at the bottom of Challenger and Night Hawk runs) and East Lodge.

### Lakeridge
- **Adapter built** (`lakeridge.py`, Dec 29). A snow widget has the date ("29 Dec."), trails "3/22", lifts "1 + Claire's Carpet/03" (2 of 3) and average base. Its "Fresh snow" figure is a weather widget's, so it isn't used.
- Only a YouTube channel link, no webcam page. Official site is `ski-lakeridge.com` (the old `ski-lakeridge.on.ca` doesn't load).

### Dagmar
- **Adapter built** (`dagmar.py`, Dec 29), with a real open-day fixture. LIFTS and RUNS tables; rows with the terrain park icon aren't counted as runs. No report date.
- **Fields:** snow base (cm), new snow (cm), conditions, per-lift status, per-run status.
- **Stale data:** shows "Snow Base: 70cm" while fully closed.
- No webcams found.

### Batawa
- Squarespace site. In season (Dec 29) the homepage has prose "Operations update" posts and a status **image**, with no numbers. No adapter; re-check mid-January.
- `robots.txt`: Squarespace's default. It blocks named AI crawlers and some URL patterns (including the `?format=json` versions of pages), but allows normal pages for everyone else.
- No webcams found.

### Sir Sam's
- Wix site. On Dec 29 the conditions page had no report data in its HTML, so it would need a headless browser. No adapter; re-check mid-January.
- `robots.txt` contains `Disallow: /`, but **only for one specific crawler (PetalBot)**. Everyone else is allowed.
- No webcams found.

### Brimacombe
- **Adapter built** (`brimacombe.py`, Dec 29). Counts the Trail and Lift Information tables (open in either session); parks have their own table.
- **Fields:** trails open (day / night), lifts open (day / night), parks open ("0 of 3"; the October note wrongly read this as lifts), snow type, conditions date, conditions note, and per-trail, per-park and per-lift status for day and night.
- **No snow depth field.**
- Only a YouTube channel link, no webcam page.

---

## What this means for the design

1. **Common format:** depth is reported as cm almost everywhere, but **new snow** comes as cm, Yes/No (Glen Eden) or not at all. Runs and lifts come as "X / Y" counts, or as per-item lists you'd count yourself. Lakeridge and Brimacombe have **no depth**, so depth is nullable in `SnowReport`, and the UI needs a "not reported" state.
2. **Stale values off-season:** Glen Eden (40 cm) and Dagmar (70 cm) showed depths while closed in October. **Settled in D26:** a depth posted while closed is saved as reported, and `reported_at` keeps the resort's own date so an old report shows as out of date.
3. **Scraping approach:** the 9 static pages use `httpx` + BeautifulSoup. Blue Mountain uses its JSON feed (D10). Only Sir Sam's would need a headless browser (e.g. Playwright); Batawa posts no numbers at all.
4. **Politeness:** two sites ask for a 10-second crawl delay. `run_scrape.py` waits 10 seconds between resorts and sends a descriptive User-Agent.
5. **Busyness feature:** the best tracking candidates are **Mount St. Louis** (2 lift-base cams), **Horseshoe** (Copeland Express chair) and **Snow Valley** (Wide Load chair), all on YouTube. Watch each one to confirm the camera actually shows a lift line.
6. **Competition note:** aggregators (OpenSnow, SnoCountry, Snow-Forecast) already list all 12 hills. This doesn't kill the idea, since none of them offers the Ontario-focused map, ranking or busyness estimate, but it's worth knowing, and it's a good interview point to address head-on.

## In-season checklist

- [ ] Re-check every report page with real in-season data (Moonstone, Horseshoe and Snow Valley were saved in December, while still closed)
- [x] Find Boler's report page (`/trailmap/`)
- [x] See what Batawa's homepage report and Sir Sam's conditions page look like in season (neither is usable yet; re-check mid-January)
- [x] Check whether Lakeridge shows snow depth in season (yes)
- [ ] Save a copy of each report page into `backend/tests/fixtures/` for parser tests (9 of 12 saved; open-day pages for Dagmar, Lakeridge, Moonstone and Horseshoe)
- [ ] Watch the candidate lift cameras and confirm which show a lift line
- [ ] Read each resort's terms of use (not checked here)
