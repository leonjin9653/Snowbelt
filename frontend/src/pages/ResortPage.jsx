import { useEffect, useState } from 'react'
import { fetchResort, fetchResorts } from '../api.js'
import { ErrorNote } from '../components/resort/ErrorNote.jsx'
import { HourlyForecast } from '../components/resort/HourlyForecast.jsx'
import { ReportFacts } from '../components/resort/ReportFacts.jsx'
import { ReportNote } from '../components/resort/ReportNote.jsx'
import { Source } from '../components/resort/Source.jsx'
import { WeatherFacts } from '../components/resort/WeatherFacts.jsx'
import { LoadingInline } from '../components/Loading.jsx'
import { StatusDot, StatusSign } from '../components/Sign.jsx'
import { SiteLogo } from '../components/SiteLogo.jsx'
import { SkyHeader } from '../components/SkyHeader.jsx'
import { SnowyName } from '../components/SnowyName.jsx'
import { ThemeSwitch } from '../components/ThemeSwitch.jsx'
import { forecastNote } from '../lib/forecastNote.js'
import { formatCm, reportIsStale, STATUS_LABELS, statusOf, weatherHeading } from '../lib/format.js'

// Loads today's conditions for this hill, plus the list (for the nearby hills).
// Nothing live is built into the page: it would soon be wrong.
function useLiveConditions(slug, loadResort, loadResorts) {
  const [live, setLive] = useState(null)
  const [error, setError] = useState(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let current = true // ignore an answer that arrives after the page moved on
    Promise.all([loadResort(slug), loadResorts()])
      .then(([detail, list]) => {
        if (!current) return
        setLive({ detail, bySlug: new Map(list.map((r) => [r.slug, r])) })
        setError(null)
      })
      .catch((e) => current && setError(e))
    return () => {
      current = false
    }
  }, [slug, attempt, loadResort, loadResorts])

  const retry = () => {
    setError(null)
    setAttempt((n) => n + 1)
  }
  return { live, error, retry }
}

// A live part of the page. Until it loads it keeps its space (page.css), so the page
// doesn't jump; if loading fails it says so, with "Try again".
// Only the first block (`main`) shows the error and "Try again", so it's said once.
function LiveBlock({ live, error, retry, main = false, children }) {
  if (live) return children()
  let content = <LoadingInline />
  if (error) content = main ? <ErrorNote onRetry={retry} /> : <p className="muted">Not loaded.</p>
  return <div className="page__pending">{content}</div>
}

// One of the nearby hills: name and distance are built in, the conditions load live
function NearbyHill({ hill, summary }) {
  let facts = null
  let status = null
  if (summary) {
    status = statusOf(summary)
    const parts = [STATUS_LABELS[status]]
    const snow = formatCm(summary.snowfall_24h_cm)
    if (snow) parts.push(`${snow} new snow in 24 h`)
    const base = formatCm(summary.latest_report?.base_depth_cm)
    if (base) parts.push(`${base} base`)
    facts = parts.join(', ')
  }
  return (
    <li className="nearby__hill">
      <a href={`/resorts/${hill.slug}`}>{hill.name}</a>
      <span className="nearby__km">{Math.round(hill.km)} km away</span>
      <span className="nearby__facts">
        {status && <StatusDot status={status} />}
        {facts}
      </span>
    </li>
  )
}

// One hill's page at /resorts/<slug>. `facts` and `nearby` are built into the page;
// the rest loads in the browser. The two loaders can be swapped in tests.
export function ResortPage({ facts, nearby, loadResort = fetchResort, loadResorts = fetchResorts }) {
  const { live, error, retry } = useLiveConditions(facts.slug, loadResort, loadResorts)
  const detail = live?.detail
  const summary = live?.bySlug.get(facts.slug)
  const report = detail?.latest_report
  const status = detail ? statusOf(detail) : null
  const stale = report && reportIsStale(report)
  const snowfall24h = summary?.snowfall_24h_cm

  return (
    <div className={stale ? 'page is-stale' : 'page'}>
      <SkyHeader className="sky--page" aurora={false}>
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
        <div className="page__status">{status && <StatusSign status={status} />}</div>
        <a className="page__map-link" href={`/?resort=${facts.slug}`}>
          See it on the map
        </a>
      </SkyHeader>

      <main className="page__main">
        <div className="page__left">
          <section aria-labelledby="today-title">
            <h2 id="today-title">Today</h2>
            {facts.description && <p className="page__description">{facts.description}</p>}
            <ReportNote note={facts.reportNote} reportUrl={facts.reportUrl} />
            <LiveBlock live={live} error={error} retry={retry} main>
              {() => (
                <>
                  <ReportFacts report={report} snowfall24h={snowfall24h} />
                  <Source resort={detail} />
                </>
              )}
            </LiveBlock>
          </section>

          <section aria-labelledby="weather-title">
            <h2 id="weather-title">Weather</h2>
            <LiveBlock live={live} error={error} retry={retry}>
              {() => {
                const note = forecastNote(detail.forecast)
                return (
                  <>
                    <h3>{weatherHeading(detail.weather, 'Now')}</h3>
                    <WeatherFacts weather={detail.weather} />
                    <h3>Next 3 days, hour by hour</h3>
                    {note && <p className="forecast-note">{note}</p>}
                    <HourlyForecast forecast={detail.forecast} />
                  </>
                )
              }}
            </LiveBlock>
          </section>
        </div>

        <aside className="page__right">
          <section aria-labelledby="nearby-title">
            <h2 id="nearby-title">Nearby hills</h2>
            <ul className="nearby">
              {nearby.map((hill) => (
                <NearbyHill key={hill.slug} hill={hill} summary={live?.bySlug.get(hill.slug)} />
              ))}
            </ul>
            <p className="muted nearby__note">Distances are in a straight line.</p>
          </section>

          <section aria-labelledby="links-title">
            <h2 id="links-title">Official links</h2>
            <ul className="page__links">
              <li>
                <a href={facts.websiteUrl}>{facts.name} website</a>
              </li>
              {facts.reportUrl !== facts.websiteUrl && (
                <li>
                  <a href={facts.reportUrl}>Snow report</a>
                </li>
              )}
              <li>
                <a href={facts.pricingUrl}>Lift tickets</a>
              </li>
            </ul>
          </section>
        </aside>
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
