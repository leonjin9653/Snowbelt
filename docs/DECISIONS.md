# Decisions

Leon makes the design decisions in this project. Each entry records the options, the trade-offs, a recommendation, and the final choice with the reason for it. Being able to explain these choices matters as much as the code.

**Status key:** 🟡 Open · ✅ Decided

---

## Foundations

### D1. Backend language and framework ✅ Python + FastAPI (Oct 29, 2026)

| Option | For | Against |
|---|---|---|
| **Python + FastAPI** | Builds on Leon's Python; same language as the scrapers and future ML; auto-generated API docs | Less "new language" learning on the backend |
| Node + Express (TypeScript) | One language across the whole stack | Learning two new things at once on a deadline |

**Recommendation:** Python + FastAPI. The new-language learning happens in the frontend (JavaScript or TypeScript) and SQL.

**Decision:** Python + FastAPI.
**Why:** Builds on existing Python skills; same language as the scrapers and future ML.

### D2. Frontend ✅ React + Leaflet, JavaScript (Oct 29, 2026)

| Option | For | Against |
|---|---|---|
| **React + Leaflet** | Industry standard; free maps with no key; lots of examples | React has a learning curve |
| Plain HTML/JS + Leaflet | Simpler | Gets messy as the sidebar and ranking grow; less resume value |
| Mapbox instead of Leaflet | Nicer-looking maps | Needs an API key; usage limits |

Also decide: **JavaScript or TypeScript?** TypeScript catches mistakes earlier and is valued by employers, but adds setup.

**Decision:** React + Leaflet, written in JavaScript.
**Why:** Industry standard with lots of examples; free maps with no API key. JavaScript over TypeScript to keep the learning curve manageable on the November deadline; TypeScript can be adopted later.

### D3. Database ✅ PostgreSQL from day one (Oct 29, 2026)

| Option | For | Against |
|---|---|---|
| **PostgreSQL from day one** | What you'll deploy anyway; strong time-series querying; resume value | Slightly more setup |
| SQLite first, move later | Zero setup | You'll do a migration mid-project |

**Recommendation:** Postgres from the start. Hosted Postgres free tiers make SQLite's setup advantage small.

**Decision:** PostgreSQL from day one.
**Why:** It's what gets deployed anyway, and it avoids a mid-project migration.

### D4. Who does the main screen serve first? ✅ Day-tripper (Dec 24, 2026)

- **Day-tripper ("where today?")**: current conditions and distance first
- **Planner ("next weekend")**: forecasts and trends first

**Decision:** Day-tripper. Markers and popups lead with open/closed status, runs open, new snow, current weather and distance. The 72 h forecast goes lower, in the resort detail view.
**Why:** It matches the data we actually collect: current reports and weather. The planner view needs weeks of history for trends, and the forecast only reaches 3 days.

---

## Data collection

### D5. Hours and pricing ✅ Manual entry each season (Oct 29, 2026)

Scraping these is fragile, and they rarely change. **Recommendation:** enter them manually each season in the resort seed file, and always link to the resort's own pricing page.

**Decision:** Enter manually each season in the resort seed file, with a link to the resort's pricing page.
**Why:** Rarely changes and is formatted differently on every site, so scraping it would be fragile code for little benefit.

**Updated Dec 29, 2026:** hours now live in `frontend/src/data/resortFacts.js`, still typed in by hand, and no longer in the seed file. The resort pages are built from that file, and the map's panel reads the same one, so the two can't disagree. `resorts.hours_text` in the database stays empty and unused.
**Rules for the facts:**
- Each one comes from the resort's own site, with its source in a comment and the date it was read shown to visitors.
- Only the usual week is stored. If a site gives no clear usual week, the page links to its hours instead.
- Something the site doesn't mention is left out, never shown as "no".
- Nothing is read from Blue Mountain's or Horseshoe's site (D10, D27).

### D6. Store forecasts, or fetch them live? ✅ Hybrid: store both (Nov 13, 2026)

Storing forecasts lets you later measure how accurate forecasts were (a good analysis project). Fetching live is simpler.

**Decision:** The decision is to have a hybrid approach. An hourly job stores the last 3 hours (raised to 24 hours on Dec 24, see D15). A job every 6 hours stores a 72-hour snapshot.
**Why:** The site reads only from the DB so it fits the free tier for Postgres and it keeps forecast history so forecast accuracy can be measured later. The alternative being storing everything hourly would be like 1GB per year with a LOT of that just being duplicates of the same rows.

### D11. SnowReport implementation ✅ Pydantic, lax mode (Nov 12, 2026)

| Option | For | Against |
|---|---|---|
| **Pydantic BaseModel** | Same library FastAPI uses; checks types when a report is created; rejects timestamps without a timezone | Extra dependency |
| Dataclass | Built in, nothing to install | Type hints aren't enforced |

**Decision:** Pydantic in lax mode (converts "45" to 45). All sanity checks live in `validate.py`, none in the model.
**Why:** BeautifulSoup scrapes data always gets wrapped with quotations so text comes out like "20". Lax mode auto converts that text into an integer 20. Strict mode would reject "20" and force every adapter to have its own int() calls to convert strings to integers.  Also having all sanity checks in validate.py is more straight forward and declutters the code.

### D18. Validation and parsing rules after the QA pass ✅ (Dec 25, 2026)

A full test pass on Dec 25 found three rules that needed a choice:

| Question | Decision | Why |
|---|---|---|
| The depth-jump check compares against the last saved report, but suspicious reports aren't saved. A real jump (0 → 120 cm on opening day) would stay "suspicious" forever. | **Compare only against a report saved in the last 48 h** (`DEPTH_JUMP_WINDOW`). | A stale pre-season 0 isn't a fair baseline. At worst, a real jump is held back for 48 h, then accepted. |
| A resort posting tomorrow's date in the evening gives a `reported_at` after `scraped_at`. | **Allow up to 1 day** (`REPORTED_AT_SLACK`). | It's normal behaviour, not bad data. |
| An optional field the parser can't read (e.g. a misspelled date). | **It becomes `None`; the scrape still succeeds**, the same in every adapter. | One unreadable optional field shouldn't throw away the rest of a good report. Missing *required* parts of the page (the runs and lifts tables) still raise, because that means the layout changed. |


---

## Distance

### D7. Distance: straight-line or driving time? ✅ Driving time via OpenRouteService (Dec 24, 2026)

Straight-line distance is free and instant. Driving time needs a routing service (free options exist, with rate limits), and roads like Highway 400 vs. back roads make a real difference.

| Routing option | For | Against |
|---|---|---|
| **OpenRouteService** | Free API key; OpenStreetMap data; one matrix call covers user → every resort | No live traffic; daily free limits |
| Mapbox Matrix | Polished; some traffic data | Card on file; terms limit storing results |
| Public OSRM demo | No key | Usage policy forbids production use |

**Decision:** Driving time from OpenRouteService's matrix API, built in Week 3. The backend makes the call (the API key stays in an env var and never reaches the browser), one request per visit, with rounded and cached coordinates. If the user denies location or the call fails, show straight-line km computed in the browser instead.
**Why:** Driving time is what a day-tripper actually decides on (D4), and the roads between the GTA and the hills make straight-line distance misleading. ORS is free with no card, and the straight-line fallback keeps distance working when it's down.

**Added Dec 28:**
- The site asks for location only when the user taps **"Use my location"**, never on page load. Browsers discourage prompts on load, and many people refuse an unexplained prompt. Without location, the list keeps its open-first, A–Z order.
- The location is **rounded to about 1 km** (2 decimal places), in the browser and again on the server, before ORS sees it. Drive times stay within a minute or two, and it pins down a neighbourhood, not a house. Rounded locations also let the CDN reuse one answer for everyone in the same square.
- The location is never saved on our side. Since D30 the visitor's own browser keeps the rounded point until the tab closes, and the page says so.

**Added Dec 29 (resort pages, step 4):**
- Each resort page has saved drive times from seven city centres (only those within 2.5 h, rounded to 5 minutes). ORS licenses its results CC BY-SA 4.0 and requires credit, so saving and publishing them is allowed.
- The credit "© openrouteservice by HeiGIT" now shows wherever a drive time or route does. It was missing from the map until now.

---

## Needed by Phase 8 (busyness)

### D8. How to measure lift wait times ✅ Track individuals in short clips (Oct 29, 2026)

**Decision:** Once an hour during operating hours, record a 2–5 minute clip from a webcam that shows a lift line. Detect and track the last ~5 people in line and measure how long they take to reach the chair. Show the average as a wait-time estimate.

**Why:** Tracking specific people through a crowd on a low-resolution, outdoor camera (snow, glare, occlusion, similar-looking riders) is a hard, real multi-object tracking problem. Solving it with measured accuracy is a strong ML project, and Leon chose it deliberately as the challenge.

**Design problems to solve in Phase 8:**

- **Clip length vs. wait length.** If the wait is longer than the clip, the tracked people won't reach the chair before the clip ends. Plan: measure how fast tracked people *advance* during the clip (position in line per minute), then estimate the full wait as line length ÷ advance rate. Direct timing works only when the wait is shorter than the clip.
- **Needs true video.** Still images refreshed every minute can't support tracking. The data audit must record which cameras are real live streams.
- **Don't build from scratch.** Start from a pretrained person detector (e.g. YOLO) and an existing multi-object tracker (e.g. ByteTrack or DeepSORT). The original work is defining each camera's lift-line region, reducing ID switches and lost tracks, fine-tuning on labeled frames from these cameras, and turning tracks into a wait time.
- **Ground truth is what makes it impressive.** Hand-time real people in recorded clips and report the estimate's error (e.g. "mean absolute error of X minutes over N clips"). A measured accuracy number is the evidence the model works.
- **Fallback.** If tracking is unreliable on a given camera, fall back to counting + Little's Law (option B below) for that camera, so the site always shows something.

**Options considered:**

| Option | How it works | Difficulty |
|---|---|---|
| A. Track individuals (original) | Continuous video, person re-identification across frames | Very hard; needs a live stream, not still images |
| **B. Count + Little's Law** | Count people in line in one frame. Wait ≈ people in line ÷ lift throughput (seats per chair × chairs per minute) | Moderate; works with still images |
| C. Short video bursts | Every N minutes, sample the stream for ~1–2 min and measure how fast the line moves | Moderate–hard; needs a live stream |
| D. Busyness index only | Count people and compare to that camera's usual count ("busier than a typical Saturday") | Easiest |

A is the chosen approach, run on short clips as in C; B and D are fallbacks.

### D10. Blue Mountain's JSON feed ⛔ Don't scrape; ask for permission (Oct 29, 2026; reversed Dec 29, 2026)

Blue Mountain's report is loaded from a third-party JSON feed (MTNPowder) using an access token embedded in its public page. The feed is the richest data source of all 12 resorts, but it isn't a published public API. See `data-audit.md`.

| Option | For | Against |
|---|---|---|
| Use the feed directly | Clean, structured, cm + inches, many fields | Not an offered API; the token can change; terms unclear |
| Render the page in a headless browser and read the visible numbers | Uses only what any visitor sees | Heavier (Playwright), slower, more fragile |
| Ask Blue Mountain for permission | Removes the doubt | May take time or get no reply |

**Decision:** Use the feed directly while the project is small. If the project grows (real traffic, or anything beyond a personal/portfolio project), ask Blue Mountain for permission or switch to reading the rendered page.
**Why:** It's by far the cleanest and richest data source, and the project is non-commercial and low-volume for now.

**Ground rules:**

- Don't hard-code or commit the token. Read it from Blue Mountain's page at scrape time (it's in the page's own request), so a token change doesn't break the scraper and no credential lives in the repo.
- Keep the request rate the same as every other resort (a few times a day).
- Keep this logic inside the Blue Mountain adapter only, so swapping to another approach later touches one file.
- Revisit this decision if the site's terms say otherwise, or if Blue Mountain asks.

**Reversed (Dec 29, 2026):** the terms do say otherwise. Leon read Blue Mountain's terms of use (Alterra Mtn. Co.), which say: *"Website access by means of bots, spiders, and similar tools is expressly prohibited, as is accessing the website for purposes of scraping or aggregating information."*

- **Decision:** don't collect Blue Mountain's report, by the feed or by any other automated means. The headless-browser option above is ruled out by the same sentence.
- **Why:** reading the feed from its own domain might dodge the wording, but not its intent, and the project shouldn't rely on that.
- **What was done:** the adapter was built and merged on Dec 29 (`c8ef5f9`), then reverted (`44a5ba6`) before any scheduled scrape ran it. The work stays in git history.
- **On the map:** Blue Mountain stays, shown as "not reported", with a link to the resort's own report. Its panel and resort page say "snowbelt doesn’t show Blue Mountain’s snow report", linked to their report, and its page has only an area line, no description.
- **Next step:** Leon asks Blue Mountain for written permission. If they say yes, revert the revert (`git revert 9bbb48c`), check the feed still works, and record the permission here.

### D9. Webcam terms of use 🟡

Check each resort's terms before processing its feeds. Never store or publish identifiable images of people. Only publish counts.

---

## Planning

### D12. MVP deadline ✅ Moved to Jan 11, 2027 (Dec 21, 2026)

**Decision:** The public MVP target moves from Nov 30, 2026 to January 11, 2027.
**Why:** The Nov 30 target was missed. Three weeks over winter break leaves room for the remaining phases (validation, two more adapters, the full API, the frontend and deployment) before the new term starts.

### D16. Name ✅ snowbelt, at snowbeltski.com (Dec 24, 2026)

"Snow App" was a placeholder.

| Option | For | Against |
|---|---|---|
| **snowbeltski.com** | Short, has "snow" in it, names the region that gets the lake-effect snow; the .com looked unregistered on Dec 24 | snowbelt.com itself is taken |
| Snow Seekers | Flows well | SnowSeekers.ca already publishes snow conditions for BC and Alberta |

**Decision:** snowbelt, with the domain snowbeltski.com.
**Why:** Short, catchy, has "snow" in it, and a matching .com looked available.
**Timing:** rename the code and repo right before starting the frontend. Until then, keep using "Snow App". The Neon database name can stay `snow_app`, since users never see it and changing it would break `DATABASE_URL`.
**Done (Dec 25, 2026):** the code, docs and User-Agents say snowbelt. Still `snow_app`, on purpose: the database name, the local folder and (for now) the GitHub repo.

### D17. MVP resort coverage ✅ All 12 resorts (Dec 24, 2026)

**Decision:** The MVP map shows all 12 target resorts, not only the ones with a working scraper.
**What this means:** the other 9 resorts need rows in `seed.sql`, which also gets them weather, since the weather jobs run for every active resort. A resort without an adapter shows its weather and "not reported yet" for snow. Adapters for the other 9 can come after the MVP.

---

## Frontend

### D19. Frontend design ✅ Trail-sign look, map plus list, desktop first (Dec 25, 2026)

Decided in a grilling session on Dec 25 (questions Q1–Q37). The main choices:

| Area | Decision |
|---|---|
| Scope | Design the whole MVP frontend now, and build it in slices. Slice 1 (Week 2) is the map, the list, the detail panel and the loading screen |
| Device | **Desktop first.** Slice 1 stacks on a phone (map above the list). The real phone layout, a bottom sheet, comes in Week 3 |
| Layout | Map plus a list of all 12 resorts: open first, then A–Z (by drive time once D7 lands). Selecting a resort swaps the list for a detail panel, and the address shows `?resort=slug` so links can be shared |
| Look | **Trail signs.** Solid-colour plates with white condensed text and a thin white keyline, used only for map markers, the wordmark and status. Everything else is flat |
| Colour | Snowpack `#FAFCFE`, Glacier `#DCEBF7`, Signpost blue `#1F5FA8` (links, selection, focus; never a status), Open green `#1E7A46`, Lift-hut charcoal `#2B3138` (closed). "No report" is a white sign with a charcoal outline |
| Type | Barlow Condensed for names and numbers, Barlow for body text, self-hosted (`@fontsource`), in sentence case. Barlow was drawn from highway signage |
| Wordmark | Lowercase **snowbelt** |
| Logo | **Map pin with two snowy peaks** (Dec 27), in Signpost blue with the sign keyline. Picked because the site is a map: a carve track and a belted peak were hard to read, and a snowflake was too generic. `logo.svg` is the full version; `favicon.svg` drops the keyline and shading so it reads at 16 px |
| Map | react-leaflet, with CARTO Positron tiles. Since Sept 2026 they need a free key (`VITE_CARTO_KEY`), which covers 5M requests a month for non-commercial use. The key is public by design, so restrict it to our domain in CARTO's dashboard |
| Liveliness | Falling snow around resorts where our latest Open-Meteo hour has snowfall (3 intensities). It is still for reduced-motion users. A radar overlay comes later, with the map-overlays add-on |
| Freshness | "7:40 am, 3 h ago" in Toronto time. A report goes stale after 36 h: its numbers fade and the source line says so |
| Forecast | 3 day summaries (snow, high and low temperature, peak wind), worked out in the browser |
| Loading | The location snowman rides a snowboard and backflips off a ramp, flies apart, and lands piece by piece: board, body, head (caught in his own arms), then the hat, over his eyes (Leon's idea, Dec 30; it replaced the stick-figure placeholder). The motion is worked out in `src/lib/rideMotion.js`, which writes the CSS keyframes, so each piece can have its own weight and timing. This one scene is drawn with light and volume (a low sun by day, the moon at night), unlike the flat rest of the site, and so is the same snowman on the map (`Snowman.jsx` draws both), because flat shapes looked cheap at full-screen size (Leon, Dec 30). Full-screen on the first visit; after 4 s it says the server is waking up, which takes a few seconds (the API starts on demand, D14). Panels and resort pages show pale placeholder rows instead |
| CSS and tests | Plain CSS with variables (`src/styles/tokens.css`), no Tailwind. Vitest for the plain functions in `src/lib/` |

**Resort pages (Week 3):** `/resorts/<slug>`, pre-rendered at build time with their own title and description, plus a `sitemap.xml`, so search engines can find each resort. They hold the hourly forecast, full hours and prices, getting there, and links to the report, trail map and webcams. The panel stays the quick view and links to the page. Trail maps are linked, not embedded, because they are the resorts' artwork.

**After the MVP:** a powder-day badge from a fixed forecast rule (no notifications, since that would need accounts), and special events kept by hand like D5.

**Why:** The day-tripper (D4) needs to scan all 12 resorts at once, so a list sits beside the map. Signs are the vernacular of a ski hill and stay legible in glare. White and light blue alone is the stock "winter app" look, so the sign motif and the real-data snow carry the identity.

---

## Hosting

### D13. Hosted database ✅ Neon (Dec 22, 2026)

| Option | For | Against |
|---|---|---|
| **Neon** | 1 GB free per project; scales to zero when idle but never pauses; plain Postgres | No file storage |
| Supabase | Storage buckets (could hold raw pages); one service for more features | 500 MB free; pauses after a week of low activity; many features we don't use |

Estimated growth: ~100–150 MB/year of snow reports and weather. Raw pages (~3 GB/year uncompressed) don't belong in the database either way.

**Decision:** Neon, free plan.
**Why:** Twice the free storage, no pausing, and it's just Postgres, which is all the app uses. Raw pages stay as 30-day GitHub Actions artifacts for now; long-term storage for them is a separate, later decision.

### D14. App hosting ✅ Vercel backend, Cloudflare Pages frontend, cron-job.org scheduler (Dec 27, 2026)

Render was chosen for the backend on Dec 24, then replaced on Dec 26. Render's 750 free instance hours are **per workspace**, shared by all its free services, and when they run out Render suspends every free service until the next month. Leon's to-do app already lives in that workspace and is kept awake around the clock (about 744 h a month), so snowbelt would have had about 6 awake hours a month before both apps went offline.

Koyeb was chosen next, on Dec 26, and dropped on Dec 27: after Mistral AI acquired it (Feb 2026), Koyeb closed its free tier to new organizations, and new accounts start on Pro at $29 a month. Our Dec 26 search missed this, which is why provider terms are now checked against current sources before choosing.

**Backend:**

| Option | For | Against |
|---|---|---|
| **Vercel function (Hobby)** | $0, no card; zero-config FastAPI; wakes in about 1–3 s; `cle1` region is AWS us-east-2, the same as Neon | Hobby is non-commercial only; serverless, so no Dockerfile and no long-running work (fine for a read-only API) |
| Koyeb free instance | Ran our Dockerfile; woke in 1–5 s | Free tier closed to new accounts (Pro, $29 a month) |
| Render Starter | Always on; one dashboard with the to-do app | About $7 a month |
| Google Cloud Run | 2M requests a month free; wakes in seconds | Needs a billing account with a card; more setup |
| Second Render workspace | Free | The docs are silent on it, and it reads as gaming the free tier |

**Frontend:**

| Option | For | Against |
|---|---|---|
| **Cloudflare Pages** | Unlimited bandwidth (fair use); 500 builds a month; a preview URL per branch | One more account |
| Vercel Hobby | Polished; 100 GB a month | Terms limit Hobby to non-commercial use; the site stops at a limit |
| GitHub Pages | No new account | Routing for the resort pages needs workarounds |
| Netlify Free | Polished | 300 credits a month: about 20 deploys (15 credits each) or 15 GB |

**Scheduler:** cron-job.org calls GitHub's `workflow_dispatch` API for the scrape and weather workflows. The jobs still run in GitHub Actions, so logs, raw-page artifacts and red-run emails don't change. It needs a fine-grained GitHub token that can only run Actions on this repo, stored at cron-job.org. Render cron is paid, and a scheduler inside the API can't work because the API only runs while answering a request.

**Keep-warm:** none. A Vercel function starts in seconds when a request arrives and the loading screen covers that. Revisit if real visits feel slow.

**Decision:** Vercel (backend), Cloudflare Pages (frontend), cron-job.org (scheduler). The Dockerfile stays for local container runs and as a ready fallback for any container host.
**Why:** All three are free with room to spare. Vercel's fast start removes the reason for a keep-warm ping, needs no card, and leaves the to-do app's Render hours alone; the site and API on different providers is normal, joined by HTTPS and CORS. Cloudflare Pages has no traffic cap and gives every branch a preview link to check before merging. Moving only the *trigger* to cron-job.org fixes the skipped runs (D15) without rebuilding the jobs. Free tiers were checked on Dec 26–27, 2026, Vercel's against its own docs; confirm limits on each provider's pricing page at sign-up.

### D15. Collection reliability ✅ Backfill now, better scheduler with D14 (Dec 24, 2026)

A diagnosis on Dec 24 found three problems:
- **GitHub cron is best-effort.** Hourly weather ran only 9 times in about 45 hours, and two daily 12:00 scrapes were dropped. Because each run only looked back 3 hours, the gaps were permanent.
- **Snow Valley returned 403** to one GitHub runner, while the same request worked from a home connection. The site is behind Cloudflare bot protection, so the likely cause is the data-centre IP. The error page wasn't kept, so this wasn't confirmed.
- **Failures were invisible.** A failed resort still left the workflow run green.

**Decision:**
- The observations job looks back 24 hours. The insert is an upsert, so re-saving hours is safe.
- On an HTTP error, keep the error page as the raw payload, plus the `server`, `cf-ray` and `cf-mitigated` headers in `error_message`. Watch the next runs.
- The scrape and weather scripts exit non-zero when any resort is `failed` or `suspicious`, so the run turns red and GitHub emails the owner.
- In Week 3, together with D14, move scheduling to an external trigger (e.g. cron-job.org calling `workflow_dispatch`) or the app host's own cron.
- If Snow Valley keeps returning 403: run its fetch from a non-data-centre IP, or ask Snow Valley to allowlist the scraper. **Never** disguise the scraper as a browser to get past bot protection.

**Why:** The backfill stops the data loss today for a one-line change. Keeping the evidence is needed before choosing a Snow Valley fix. A red run is the cheapest possible alert. A proper scheduler belongs with the hosting decision, not before it.

### D20. Security hardening after the Dec 27 review ✅ (Dec 27, 2026)

A security review on Dec 27 found no leaked secrets, but several places where one mistake could cost the collected history. Leon chose these fixes:

- **Read-only API role (S-02).** The API connects as `snowbelt_api` (`backend/db/roles.sql`): `SELECT` on the three tables it reads, read-only by default, 5 s statement timeout, at most 10 connections. The collectors keep the owner role. *Why:* the API faces the internet, so a bug or injection there should not be able to change, delete or read logs. Applied on Neon and in Vercel on Dec 27.
- **Schema guard (S-06).** `schema.sql` refuses to run on Neon, and anywhere else unless the session first runs `SET snowbelt.allow_reset = 'yes';`. *Why:* the file drops every table; a rule in CLAUDE.md is not enough protection on its own.
- **Workflow hardening (S-07, S-10, S-11).** Actions pinned to commit SHAs, Dependabot proposes updates monthly, workflows get read-only `GITHUB_TOKEN` permissions, manual inputs go through environment variables, and a `concurrency` group stops overlapping runs. *Why:* a tag like `v4` can be moved to different code by whoever controls the action; a pinned SHA can't.
- **Email spoofing (S-16).** SPF `-all`, DMARC `p=reject` and a null MX on snowbeltski.com, plus DNSSEC. *Why:* the domain sends no email, so nobody should be able to send mail as it. Since Jan 1 the domain receives mail at one address (D29); it still sends none.
- **CDN caching (S-05).** `/resorts` responses are cached by Vercel's CDN for 5 minutes (see ARCHITECTURE). *Why:* the data changes hourly at most, and caching keeps traffic spikes off Neon's free compute.
- **Backups (S-01).** A GitHub Actions job in the private repo `leonjin9653/snowbelt-backups` runs `pg_dump` daily (two tries, at 07:30 and 19:30 UTC) as the read-only `snowbelt_backup` role, and commits the dump there. It refuses to save a dump that doesn't read back or is missing a table. Options were a daily dump to a private repo, a weekly dump on Leon's laptop, or a daily dump to Cloudflare R2. *Why:* the private repo is free, hands-off and needs no new account; the dumps are about 110 KB, so years of daily copies fit easily; keeping the workflow in the private repo means the database secret never touches the public one. The first dump (Dec 28) was restored locally and matched Neon row for row. The manual Dec 27 dump is kept outside the repo too.

## Planning (continued)

### D22. MVP finish plan and working rules ✅ (Dec 28, 2026)

With two weeks to Jan 11 and classes starting the week of Jan 5, Leon set the rest of the MVP:

- **Scope:** everything in Week 3, plus the Glen Eden, Dagmar and Blue Mountain adapters.
- **Order:**
  1. Open-day fixtures
  2. Drive times, with a deliberately simple UI
  3. A dedicated frontend design session and the redesign build, including the phone bottom sheet, with Glen Eden and Dagmar built alongside
  4. The missed-run alert
  5. Blue Mountain
  6. Resort pages
  7. Design follow-ups
  8. README and resume bullet
- **Cut order if behind:** Blue Mountain adapter → resort pages. Never cut: fixtures, drive times, the design session and its build, the missed-run alert, README.
- **SQL:** until Jan 11, Claude writes the SQL as well: API queries, grants, data updates. Each comes with a short explanation, so Leon can still explain it. Statements that change the live database run only after Leon okays that specific statement. The ranking algorithm stays Leon's.
- **Design:** a back-and-forth design session with the Impeccable plugin, after drive times, until the site looks good to Leon's standards, not plain or boring. Impeccable then reviews every frontend branch.

**Why:** The deadline is fixed, and the holiday week has the most time, so the heavy work goes there. Drive times come before the design session, so the redesign can include their UI instead of building it twice. The design work is protected because Leon wants the site to look good, not just work. The resort pages can ship right after Jan 11, and Blue Mountain is the riskiest adapter (D10), so those two go first if time runs short.

### D24. Weather fetch retries ✅ (Dec 28, 2026)

- **What:** `collectors/weather.py` `fetch()` tries up to 3 times, waiting 10 s and then 30 s. It retries timeouts and dropped connections, 429 "too many requests", and 5xx server errors. When Open-Meteo sends a `Retry-After`, that wait is used instead, capped at 60 s. Other errors, such as a 400, fail at once. The weather workflow's time limit goes from 10 to 20 minutes to leave room for the waits.
- **Not done (yet):** treating a run as passing when only 429s or timeouts failed and the stored weather is still fresh. Leon chose to see first whether retries alone stop the false-alarm emails.

**Why:** On Dec 28 two runs failed for a moment: a TLS timeout for two resorts, and a 429 for all twelve, likely because the GitHub runner's shared address had used up the free quota. A manual rerun worked both times. No data is lost when a run fails, since each run re-fetches the past 24 hours, but every failure emails Leon. A short wait and retry fixes passing problems without hiding real outages.

### D25. Road route to the open resort ✅ (Dec 28, 2026)

- **What:** once a visitor has turned location on, opening a resort draws the road route on the map from a soft "You're about here" circle to the resort. The panel says the drive time and road distance, and "Estimated drive time. Traffic isn't counted."
- **How:** a new `GET /route?lat=&lng=&resort=slug` asks OpenRouteService's directions service for the driving route. It uses the same key and service as drive times (D7). The point is rounded to 2 decimals (about 1 km) before use and never stored, and the same southern Ontario box applies. The line is thinned with Douglas–Peucker (about 30 m) to a few hundred points. The CDN shares each answer for a day per rounded point and resort, which keeps us well inside ORS's free limit (about 2,000 routes a day). If ORS fails, the panel falls back to the drive time from `/drive-times` and no line is drawn.
- **Map view:** the map doesn't zoom or pan to fit the route (Leon's choice). It only follows the resort as before.
- **One URL per answer (Dec 28 review):** `/route` and `/drive-times` answer only the exact URL the site writes (rounded coordinates, parameters in order, nothing extra). Any other spelling gets a 308 redirect to it, without calling ORS. The CDN caches by exact URL, so otherwise a script adding `&x=1` or unrounded coordinates could skip the cache and use up ORS's daily quota for everyone. ORS also searches up to 5 km from the visitor and 2 km from a resort for a road (its default is 350 m; Moonstone's pin is further than that from any road).
- **Options considered:** a straight dashed line (no new endpoint, but it doesn't follow roads), and calling ORS from the browser (it would expose the key). Leon chose the backend route.

**Why:** "How far, and how long to drive?" is the day-tripper's real question, and the road line answers it at a glance. Traffic isn't modelled by ORS's free service, so the note says so plainly.

### D26. Adapters for the remaining hills ✅ (Dec 29, 2026)

A one-request-per-page check on Dec 29 showed the October audit was out of date: Lakeridge now posts a depth, Chicopee's numbers are in the plain HTML, and Boler's report is on its `/trailmap/` page.

- **Built (Dec 29):** Glen Eden, Dagmar, Boler, Lakeridge, Chicopee, Brimacombe. All are plain HTML, read with `httpx` + BeautifulSoup, with no new library. Blue Mountain follows under D10.
- **Skipped for now:** Batawa (prose "operations update" posts and a status image, no numbers) and Sir Sam's (Wix, nothing in the HTML; it would need a headless browser). Re-check both in mid-January.
- **A depth posted while a hill is closed is saved as reported** (Leon). A closed hill can have real man-made snow, and the panel already shows "Closed", the source and the update time beside it.
- **Old reports are kept with their own date.** Chicopee's page still carried last season's report (Apr 6, 2026). The adapter keeps that date, so the map shows "Report out of date" instead of passing it off as today's.
- **Counting rules, the same everywhere:** use the resort's own "X / Y" when the page gives one (Glen Eden's open counts, Boler, Lakeridge, Chicopee). Otherwise count the listed items, open in either the day or night session, leaving terrain parks out where the page marks them (Dagmar, Brimacombe). A hill counts as closed only when every run is marked closed; anything else with 0 runs open is "unknown".
- **Order change versus D22 (Leon):** these adapters came right after Glen Eden and Dagmar, then the missed-run alert, then Blue Mountain, then resort pages.

**Why:** more hills with real data on the map is worth more than any other remaining feature, and the plain-HTML ones cost about an hour each. Every adapter has fixture-only tests, and a test checks that each one has a `seed.sql` row naming it.

### D21. Missed-run alert ✅ (Dec 29, 2026)

*Referenced on the roadmap since Dec 28 but never written down; recorded here with what was built.*

- **What:** `GET /health/freshness` reports, for each scheduled job, when it last saved a row: hourly weather observations (`max(fetched_at)`), the 6-hourly forecast, and snow reports (`max(scraped_at)`). It returns 200 when each is within its limit and 503 when one isn't, naming it. A fourth cron-job.org job calls it hourly and emails Leon on a failure.
- **Limits (Leon):** observations 3 h, forecast 13 h (added on Dec 29; the roadmap had only the other two), snow reports 24 h. Scrapes run 3 times a day with a 15-hour overnight gap, so 24 h never fires for one skipped run. A tighter 18 h was considered and turned down.
- **Scope:** the newest row across all hills, so it answers "did the job run?". A single hill failing already turns its run red and emails Leon (D15), so the alert doesn't repeat that.
- **How:** one read-only query with three `max()` lookups, run as the existing read-only API role, so no new grants are needed. The answer is never cached, so an alert never sees an old "ok". A query error answers 503; if the database can't be reached at all, the API answers 500, which also counts as a failure at cron-job.org.

**Why:** a scheduler outage (cron-job.org down, an expired token, a workflow GitHub turned off) makes no red run and no email; the map just goes stale. Checking the data itself catches every cause at once, for one endpoint and a free cron job.

### D27. Horseshoe on hold until it gives permission ⛔ (Dec 29, 2026)

- **What:** Leon read Horseshoe's terms of use. They allow use of the site for personal, non-commercial purposes. snowbelt is non-commercial, but showing the report publicly to other people goes beyond personal use.
- **Decision (Leon):** stop scraping Horseshoe and email them for permission, together with the Blue Mountain request (D10). Horseshoe is taken out of `ADAPTERS` in `run_scrape.py`. Its adapter, fixtures and tests stay in the repo, so adding it back is one line. A test checks that neither hill is in the scrape list.
- **On the map:** Horseshoe stays, with a link to its own report. Its panel and resort page say "snowbelt has paused Horseshoe’s snow report", linked to their site, and its page has only an area line, no description.
- **History (Dec 30, Leon):** `GET /resorts/{slug}/history` returns only the weather for Horseshoe and Blue Mountain, never their reports, and their pages show no season section.
- **Its last report is hidden (Dec 31, Leon):** `/resorts` and `/resorts/{slug}` give no report for either hill, whatever is in the database. The reports collected until Dec 29 stay there. The list, panel and page say "Report on their site".
- **Next step:** Leon has emailed Horseshoe. If they say yes in writing, add it back to `ADAPTERS`, take it out of `REPORTS_ON_HOLD` in `backend/app/history.py`, and note the permission here.

**Why:** the same reasoning as D10. When a resort's terms limit how its information can be used, snowbelt asks first instead of relying on a loose reading.

### D28. Fixes from the pre-launch audit ✅ (Dec 31, 2026)

*A review of the whole codebase on Dec 30, fixed in five branches. What changed and why, by area.*

**Reading resort pages**
- **Snow Valley was open for four days while snowbelt said 0 of 21 runs.** Its "0/21 open" headings stay at 0 on open days, and its status cell held only hours ("900AM - 900PM"). The adapter now counts the icons in the run and lift lists, and only checks the headings' totals. An open-day page is saved as a fixture, because a closed page edited to look open can't show this kind of surprise.
- **A resort's own "Closed" beats leftover run counts** when no lift runs; the run count is then "not reported". Closed with lifts running is a contradiction, so the status is unknown.
- **Runs marked open with no lift running means closed** (added Jan 1). Boler marked 7 runs open the day before its opening day, and snowbelt called it open. The run count is then "not reported". The exception is a resort that says "open" in words. A day that had an open reading still counts as open in the history, so lifts stopping at closing time doesn't change it. The cost: a hill that lists its runs before its lifts start shows as closed until the next reading. No reading had done that by Jan 1.
- **"Open" must mean now.** "Open Saturday" or "Open Jan 9" doesn't count as open.
- **Shared code:** fetching, `X / Y` counts, dates and open/closed wording live in `collectors/parsing.py`, not in each adapter. A timeout or server error gets one retry after 10 s; a refusal (403) never does.
- **Third "unknown" in a row turns the run red, once.** The report is still saved. This is how a page that changed quietly gets noticed.
- **Scrape times** are 7 AM, noon and 4 PM Toronto time, set in Toronto time at cron-job.org. From Dec 28 to 31 they ran at noon, 5 PM and 9 PM, because the UTC hours had been entered as Toronto time.

**Only claims the data supports**
- **"4 hills reported open"** replaces "4 of 12 hills open today" (Leon). Hills with no report here may be open too. With no current report at all it says "No current reports".
- **Out-of-date reports lose their numbers** in the map's list and in nearby hills; they only say "Report out of date".
- **The surface guess counts rain at any temperature.** Precipitation in an hour with 0 cm of snowfall is rain, so freezing rain now gives "Firm, maybe icy". It says "froze" only when it was −0.5 °C or colder for 2 hours after, and "no thaw" only when it never went above 0 °C.
- **An hour's snowfall fell before its timestamp**, so the midnight hour counts for the day that just ended, in the forecast as in the season chart. The forecast sentence covers only the 3 days shown under it, and a forecast over 12 hours old says how old it is.
- **"Since yesterday" compares the report on the page**, and only when it says open and was read after 10 AM. Earlier than that, a page can still show last night's numbers.
- **"Snowfall, 24 h" needs 20 of the 24 hours**, or it's "Not reported": a total with hours missing is too low.
- **Hours posted for certain weeks disappear after their last day.** Since replaced by dated periods (D29).
- **Batawa and Sir Sam's say snowbelt doesn't collect their report**, instead of "No report yet".
- The "Reported new snow, 7 days" row is gone from the pages: hardly any hill posts it. The API still returns it.

**Phones, keyboards and screen readers**
- **The phone panel shows the facts first (Leon).** The name fits on one line, as big as the screen allows (up to 34 px; the snow on the letters scales with it). With half the sheet up, runs, lifts and base show at 390×664, and runs and lifts at 375×553. Before, no conditions showed there. The drive time and the "Full page" link moved under the report.
- **"Try again" keeps the error on screen** and says "Trying…" until the answer comes; it used to go blank. Requests give up after 15 s. If the list can't be refreshed in the background, a line over it says when its conditions are from.
- **Only an old report's numbers are muted**, by colour. Fading also hit the live weather and fell below the contrast minimum.
- **Map pins open with Enter or Space**, and screen readers hear the status after the name.
- **Going back returns the list to where it was**, with keyboard focus on the hill just viewed.
- A second finger no longer moves the sheet, and the theme switch works where storage is blocked (the choice lasts until the page closes).

**When something fails**
- **Requests that sidestep the CDN's cache never reach the database.** Another site's origin gets 403, and extra query strings on `/resorts` redirect to the plain address. Each used to miss the cache and run on Neon.
- **A database that doesn't answer gives a clean 503 after 4 s**, and drive times give their connection back before the slow call to OpenRouteService.
- **Resort pages load their three parts on their own.** Conditions show without waiting for the nearby hills or the season, and a crash in the season chart hides only the chart. `/resorts/{slug}` now has `snowfall_24h_cm` too.
- **The SQL is tested on a real Postgres** (`tests/test_sql.py`), a temporary one in GitHub's test run. `schema.sql` drops tables, so the tests refuse any database that isn't on localhost with "test" in its name.
- **Weather:** an answer with no values counts as a failed run, and a missing value never replaces a saved one.
- **GitHub's own schedules are gone** from both workflows. They only ever skipped themselves. cron-job.org starts every run (D14), and the hourly freshness check still warns when one stops (D21).
- **Headers for the site** (`dist/_headers`, written by the build): no other site can show snowbelt in a frame, hashed files are cached for a year, and a Content-Security-Policy blocks scripts, images and connections from places it doesn't list. It ran in report-only mode first; the only thing the live site logged was Cloudflare's analytics script.
- **Cloudflare Web Analytics stays on for now (Leon, Dec 31)**, to have a real visitor number for his resume. This replaces "No analytics" in the resort pages plan. To drop it later: choose Disable under Web Analytics in Cloudflare, and take `static.cloudflareinsights.com` out of `frontend/src/pages/headers.js`.
- **A Cloudflare build without the API address or the map key fails**, instead of publishing a broken site.
- **Rate limit on `/drive-times` and `/route` (Leon, Dec 31):** 30 requests per 10 minutes for each IP address, as a Vercel firewall rule, then 429. They share OpenRouteService's daily quota. The free plan allows one such rule and 1,000,000 allowed requests, and 10 minutes is its longest window. It slows a script down but can't stop one that uses many addresses; the site then shows straight-line distances.

**Simplified before launch**
- **Resort pages no longer load the snowman animation.** Their loading bars shared a file with the full-screen ride. The bars now have their own file (`LoadingRows.jsx`) and the pages skip the ride's code and styles.
- **The aurora stops moving by day**, when it can't be seen. It now also holds still for visitors who ask for less motion; that rule was being overruled by a more specific one.
- **Deleted:** the empty design switcher, the unused loader settings of the resort page, and `hours_text` in the API's answer (hours come from `resortFacts.js`, D5). The database column stays.
- **Left alone on purpose:** the two table styles, the page headers and the two location hooks look alike, but merging them saves little and could break something just before launch.

### D29. Fixes from the Jan 1 check of the live site ✅ (Jan 1, 2027)
Another agent went through the live site. Its findings were checked against the code, live data and the hills' own pages.

**Hours show only on the dates a hill posted them for (Leon)**
- **Why:** hours are typed in by hand (D5) and had an end date but no start date. On Jan 1 the site said Lakeridge opens at 9 am (it was 10), gave Sir Sam's January weeks early, and listed daily hours for Chicopee and Glen Eden, which hadn't opened.
- **What:** each hill has a list of dated `periods` in `resortFacts.js`, closed days and holidays included. On any other date the page links to the hill's own hours. Chicopee and Glen Eden have no hours until they open and post them.
- **Exception:** Snow Valley posts one usual week without dates and is open, so that week stays.
- **Rejected:** links only (an extra click for everyone), and reading hours automatically (one more parser per hill).
- **Upkeep:** recheck when a period runs out. The dates are in ROADMAP.

**The snow guess agrees with the temperature beside it**
- **Why:** the label changed at exactly 1.0 °C, but the page rounds. At 10 am on Jan 1 Moonstone (0.5 °C) said "Firm, maybe icy" and Lakeridge (1.1 °C) said "Soft or wet snow", and both showed 1°C.
- **What:** anything shown as 1 °C or more now counts as warm, so "icy" or "packed" never sits beside it. The first warm hour after a freeze says "Starting to soften", because snow that froze overnight doesn't soften at once. After 2 warm hours, or with rain since the freeze, it's "Soft or wet snow".

**"Check with the resort" and a contact address, wherever conditions show (Leon)**
- **Why:** the line about checking before you drive was only on the full pages, and there was no way to report a mistake.
- **What:** `CheckFirst.jsx` shows both lines at the end of the list, in every hill's panel and at the bottom of the full pages. They can't be closed, unlike the note under the map.
- **hello@snowbeltski.com** is forwarded by Cloudflare Email Routing (free) to an inbox made for snowbelt; any other address is refused. It only receives, so replies come from that inbox. Rejected: GitHub issues (most skiers have no account) and putting a Gmail address on the site (harder to change later).
- **Mail records:** Cloudflare's three MX records and its DKIM key replace the null MX. SPF is `v=spf1 include:_spf.mx.cloudflare.net -all`, stricter than the `~all` Cloudflare suggests, and DMARC stays at `p=reject`.
- **The address is added in the browser, not built into the pages.** Cloudflare rewrites addresses in the HTML it serves to hide them from spammers, and React would then find a page that isn't the one it built.

### D30. A friend's review: ask once, explain the dots, say what we collect ✅ (Jan 1, 2027)

**Location is asked for once (Leon)**
- **Why:** the snowman came back on every reload, which is annoying on a phone. Nothing was remembered, and iPhones can show their own permission question again after a reload too.
- **What:** any answer to the snowman, or any use of the location button, is remembered for good (localStorage). Ignoring him counts for that tab only. After a yes, the rounded point stays in that tab (sessionStorage), so reloads and full resort pages reuse it without asking. The browser drops it when the tab closes. The code is in `frontend/src/lib/place.js`.
- **On a later visit** nobody asks, and the location button turns distances on with one tap.
- **Rejected:** keeping the location for 30 days. It would leave an approximate home address in the browser, be wrong when someone travels, and need its own "forget" button.

**A legend in the list's top line (Leon)**
- **Why:** gold and solid grey-blue are open and closed, but a hollow ring covers four cases: the report is only on the hill's site, there's no report yet, it's out of date, or it's unclear. Nothing explained that.
- **What:** "Open", "Closed" and "Check their site" share the line that already said "24 h snow", so the legend takes no extra height on most phones (it wraps to a second line at 320 px). "Check their site" is the right advice in all four ring cases, and each row still gives the exact reason.
- It draws the same `StatusDot` as the rows, so the two can't drift apart. Screen readers skip it, because each row already says its status in words.

**A privacy page at `/privacy` (Leon)**
- **Why:** to be open about what the site takes from visitors.
- **What:** plain words, linked from the list, every hill and the snowman's question. It says "a student in Ontario", with no name.
- **Rule:** every claim is true of the code or comes from the company's own policy. Where a company gives no figure, the page links to its policy and doesn't guess. A test lists every key the site saves in the browser, so a new one has to be added there and to the page.
- **Change the page and its date** when a service is added or dropped, something new is saved, or Web Analytics is turned off.
- It's an honest description, not legal advice.
