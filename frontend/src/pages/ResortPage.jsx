import { useEffect, useState } from 'react'
import { fetchHistory, fetchResort, fetchResorts } from '../api.js'
import { ErrorBoundary } from '../components/ErrorBoundary.jsx'
import { ErrorNote } from '../components/resort/ErrorNote.jsx'
import { GettingThere } from '../components/resort/GettingThere.jsx'
import { HourlyForecast } from '../components/resort/HourlyForecast.jsx'
import { ReportFacts } from '../components/resort/ReportFacts.jsx'
import { ReportNote } from '../components/resort/ReportNote.jsx'
import { SeasonChart } from '../components/resort/SeasonChart.jsx'
import { Source } from '../components/resort/Source.jsx'
import { VisitFacts } from '../components/resort/VisitFacts.jsx'
import { WeatherFacts } from '../components/resort/WeatherFacts.jsx'
import { LoadingRows } from '../components/Loading.jsx'
import { StatusDot, StatusSign } from '../components/Sign.jsx'
import { SiteLogo } from '../components/SiteLogo.jsx'
import { SkyHeader } from '../components/SkyHeader.jsx'
import { SnowyName } from '../components/SnowyName.jsx'
import { ThemeSwitch } from '../components/ThemeSwitch.jsx'
import { forecastNote } from '../lib/forecastNote.js'
import {
  formatCm,
  heldStatusOf,
  STATUS_LABELS,
  weatherHeading,
} from '../lib/format.js'
import {
  hasEnoughHistory,
  openDayRecord,
  seasonDays,
  shortDate,
  sinceYesterday,
  surfaceGuess,
} from '../lib/history.js'

// Coming back to the tab after this long reloads the conditions (the map does the same)
const REFRESH_AFTER_MS = 15 * 60 * 1000

// Loads three things on their own, so a slow or failed one never holds up the others:
// this hill's conditions and forecast, the list (for the nearby hills) and the season so
// far. Only the first can show an error; without the other two, the page just leaves
// those parts out.
// Nothing live is built into the page: it would soon be wrong. It reloads when the
// tab comes back after a while, and re-renders each minute so "2 h ago" stays true.
function useLiveConditions(slug, loadResort, loadResorts, loadHistory) {
  const [detail, setDetail] = useState(null)
  const [bySlug, setBySlug] = useState(null)
  const [history, setHistory] = useState(null)
  const [error, setError] = useState(null)
  const [attempt, setAttempt] = useState(0)
  const [trying, setTrying] = useState(false)
  const [loadedAt, setLoadedAt] = useState(0)
  const [, setMinute] = useState(0)

  useEffect(() => {
    let current = true // ignore an answer that arrives after the page moved on
    const ifCurrent = (use) => (answer) => current && use(answer)
    loadResort(slug)
      .then(
        ifCurrent((detail) => {
          setDetail(detail)
          setLoadedAt(Date.now())
          setError(null)
        }),
      )
      .catch(ifCurrent(setError))
      .finally(ifCurrent(() => setTrying(false)))
    loadResorts()
      .then(ifCurrent((list) => setBySlug(new Map(list.map((r) => [r.slug, r])))))
      .catch(() => {})
    loadHistory(slug)
      .then(ifCurrent(setHistory))
      .catch(() => {})
    return () => {
      current = false
    }
  }, [slug, attempt, loadResort, loadResorts, loadHistory])

  useEffect(() => {
    const onVisible = () => {
      const old = Date.now() - loadedAt > REFRESH_AFTER_MS
      if (document.visibilityState === 'visible' && loadedAt && old) setAttempt((n) => n + 1)
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [loadedAt])

  useEffect(() => {
    const id = setInterval(() => setMinute((n) => n + 1), 60 * 1000)
    return () => clearInterval(id)
  }, [])

  const retry = () => {
    setTrying(true) // the error stays up until the new answer comes
    setAttempt((n) => n + 1)
  }
  return { detail, bySlug, history, error, trying, retry }
}

// A live part of the page. Until it loads it keeps its space (page.css), so the page
// doesn't jump; if loading fails it says so. Only the first block (`main`) shows the
// error and "Try again", so it's said once; `fallback` is a way around it.
// `size` says how much room to keep, in page.css.
function LiveBlock({ ready, error, trying, retry, main = false, size, rows, fallback, children }) {
  if (ready) return children()
  if (!error) {
    return (
      <div className={`page__pending page__pending--${size}`}>
        <LoadingRows rows={rows} />
      </div>
    )
  }
  return main ? (
    <ErrorNote onRetry={retry} trying={trying}>{fallback}</ErrorNote>
  ) : (
    <p className="muted">This isn’t loading either. Use Try again under Today.</p>
  )
}

// One of the nearby hills: name and distance are built in, the conditions load live.
// "Snowfall" is our weather reading. An out-of-date report's base isn't shown.
function NearbyHill({ hill, summary }) {
  let facts = null
  let status = null
  if (summary) {
    status = heldStatusOf(summary, hill.held)
    const parts = [STATUS_LABELS[status]]
    const snow = formatCm(summary.snowfall_24h_cm)
    if (snow) parts.push(`${snow} snowfall in 24 h`)
    const base = status === 'stale' ? null : formatCm(summary.latest_report?.base_depth_cm)
    if (base) parts.push(`${base} base`)
    facts = parts.join(', ')
  }
  return (
    <li className="nearby__hill">
      <a href={`/resorts/${hill.slug}`}>{hill.name}</a>
      <span className="nearby__km">{Math.round(hill.km)} km</span>
      <span className="nearby__facts">
        {status && <StatusDot status={status} />}
        {facts}
      </span>
    </li>
  )
}

// Our own estimate, so it's kept apart from the resort's figures and says why
function Surface({ label, reason }) {
  return (
    <div className="surface">
      <h3>Snow surface, our guess</h3>
      <p>
        <strong>{label}.</strong> {reason}
      </p>
      <p className="muted">Worked out from the weather, not reported by the resort. Grooming changes it.</p>
    </div>
  )
}

function Season({ name, days }) {
  const season = seasonDays(days)
  return (
    <section className="page__card page__season" aria-labelledby="season-title">
      <h2 id="season-title">Season so far</h2>
      <p>{openDayRecord(days)}</p>
      <SeasonChart days={season} />
      <p className="muted season__source">
        {`Reports from ${name}’s website, collected by snowbelt since ${shortDate(season[0].date)}. `}
        Snowfall from Open-Meteo.
      </p>
    </section>
  )
}

// One hill's page at /resorts/<slug>. `facts` and `nearby` are built into the page;
// the rest loads in the browser. The two loaders can be swapped in tests.
// Blocks: Today, nearby hills, the side block (getting there, hours, about, links), then
// Weather, then the season so far, full width. On phones they stack in that order, so nearby hills come before the long
// forecast. From 900 px Today, Weather and nearby hills join into one block on the left,
// about as tall as the side block on the right (page.css).
export function ResortPage({
  facts,
  nearby,
  loadResort = fetchResort,
  loadResorts = fetchResorts,
  loadHistory = fetchHistory,
}) {
  const { detail, bySlug, history, error, trying, retry } = useLiveConditions(
    facts.slug,
    loadResort,
    loadResorts,
    loadHistory,
  )
  const report = detail?.latest_report
  // Snowbelt doesn't show this hill's report, and a note says why
  const held = Boolean(facts.reportNote)
  const status = detail ? heldStatusOf(detail, held) : null
  const change = history && sinceYesterday(history.days, report)
  const surface = history && status === 'open' ? surfaceGuess(history.recent_hours) : null
  const snowfall24h = detail?.snowfall_24h_cm

  return (
    <div className="page">
      <SkyHeader className="sky--page">
        <div className="sky__top">
          <SiteLogo />
          <ThemeSwitch />
        </div>
        <nav className="breadcrumb" aria-label="Breadcrumb">
          <ol>
            <li>
              <a href="/">Home</a>
            </li>
            <li>
              <a href="/resorts">Resorts</a>
            </li>
            <li aria-current="page">{facts.name}</li>
          </ol>
        </nav>
        <h1>
          {/* Snow on the letters from the snow that fell in 24 h, once it's loaded */}
          <SnowyName name={facts.name} cm={snowfall24h} open={status === 'open'} />
        </h1>
        <p className="page__area">{facts.area}</p>
        <div className="page__status">
          {status && <StatusSign status={status} />}
        </div>
        <a className="page__map-link" href={`/?resort=${facts.slug}`}>
          See it on the map
        </a>
      </SkyHeader>

      <main className="page__main">
        <section className="page__card page__today" aria-labelledby="today-title">
          <h2 id="today-title">Today</h2>
          <ReportNote note={facts.reportNote} reportUrl={facts.reportUrl} />
          <LiveBlock
            ready={detail}
            error={error}
            trying={trying}
            retry={retry}
            main
            size={held ? 'none' : 'report'}
            rows={held ? 0 : 6}
            fallback={<a href={facts.reportUrl}>See {facts.name}’s own snow report</a>}
          >
            {() => (
              <>
                {change && <p className="since-yesterday">{change}</p>}
                <ReportFacts report={report} explained={held} />
                {surface && <Surface {...surface} />}
                <Source resort={detail} show="report" />
              </>
            )}
          </LiveBlock>
        </section>

        <section className="page__card page__nearby" aria-labelledby="nearby-title">
          <h2 id="nearby-title">Nearby hills</h2>
          <ul className="nearby">
            {nearby.map((hill) => (
              <NearbyHill key={hill.slug} hill={hill} summary={bySlug?.get(hill.slug)} />
            ))}
          </ul>
          <p className="muted nearby__note">{`Straight-line distances from ${facts.name}.`}</p>
        </section>

        <aside className="page__card page__side">
          <section aria-labelledby="there-title">
            <h2 id="there-title">Getting there</h2>
            <GettingThere facts={facts} status={status} />
          </section>

          <section aria-labelledby="visit-title">
            <h2 id="visit-title">Hours and good to know</h2>
            <VisitFacts facts={facts} />
          </section>

          {facts.description && (
            <section aria-labelledby="about-title">
              <h2 id="about-title">About {facts.name}</h2>
              <p className="page__description">{facts.description}</p>
            </section>
          )}

          <section aria-labelledby="links-title">
            <h2 id="links-title">{`On ${facts.name}’s site`}</h2>
            <ul className="page__links">
              <li>
                <a href={facts.websiteUrl}>Home page</a>
              </li>
              {facts.reportUrl !== facts.websiteUrl && (
                <li>
                  <a href={facts.reportUrl}>Snow report</a>
                </li>
              )}
              <li>
                <a href={facts.pricingUrl}>Lift tickets</a>
              </li>
              {facts.trailMapUrl && (
                <li>
                  <a href={facts.trailMapUrl}>Trail map</a>
                </li>
              )}
              {facts.webcamsUrl && (
                <li>
                  <a href={facts.webcamsUrl}>Webcams</a>
                </li>
              )}
            </ul>
          </section>
        </aside>

        <section className="page__card page__weather" aria-labelledby="weather-title">
          <h2 id="weather-title">Weather</h2>
          <LiveBlock ready={detail} error={error} size="weather" rows={8}>
            {() => {
              const note = forecastNote(detail.forecast)
              return (
                <>
                  <h3>{weatherHeading(detail.weather, 'Now')}</h3>
                  <WeatherFacts weather={detail.weather} snowfall24h={snowfall24h} />
                  <h3>Next 3 days, hour by hour</h3>
                  {note && <p className="forecast-note">{note}</p>}
                  <HourlyForecast forecast={detail.forecast} fetchedAt={detail.forecast_fetched_at} />
                  <Source resort={detail} show="weather" />
                </>
              )
            }}
          </LiveBlock>
        </section>

        {/* An extra: if it ever crashes, the rest of the page carries on without it */}
        <ErrorBoundary fallback={null}>
          {history && hasEnoughHistory(history.days) && <Season name={facts.name} days={history.days} />}
        </ErrorBoundary>
      </main>
      <footer className="page__footer">
        <p>
          snowbelt isn’t affiliated with {facts.name}. Conditions change, so check with the resort
          before you drive.
        </p>
        <p>
          Weather from <a href="https://open-meteo.com/">Open-Meteo</a> (CC BY 4.0). Snow reports
          from each resort’s website.
        </p>
        <p>
          <a href="/resorts">All resort pages</a>
        </p>
      </footer>
    </div>
  )
}
