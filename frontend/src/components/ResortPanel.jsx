import { useEffect, useRef, useState } from 'react'
import { fetchResort, NotFoundError } from '../api.js'
import {
  dailySummaries,
  formatClock,
  formatCm,
  formatCount,
  formatReportDate,
  formatReportTime,
  formatTemp,
  formatWind,
  reportIsStale,
  statusOf,
  weatherIsStale,
} from '../lib/format.js'
import { tripText } from '../lib/distance.js'
import { LoadingInline } from './Loading.jsx'
import { StatusSign } from './Sign.jsx'
import { SiteLogo } from './SiteLogo.jsx'
import { SkyHeader } from './SkyHeader.jsx'
import { SnowyName } from './SnowyName.jsx'

// One row of a facts list. Missing values say "Not reported", never 0.
function Fact({ label, value }) {
  return (
    <div className="fact">
      <dt>{label}</dt>
      <dd className={value == null ? 'is-missing' : undefined}>{value ?? 'Not reported'}</dd>
    </div>
  )
}

function Forecast({ forecast }) {
  const days = dailySummaries(forecast)
  if (days.length === 0) return <p className="muted">No forecast yet.</p>
  return (
    <table className="forecast">
      <thead>
        <tr>
          <th scope="col">Day</th>
          <th scope="col">Snow</th>
          <th scope="col">High / low</th>
          <th scope="col">Wind</th>
        </tr>
      </thead>
      <tbody>
        {days.map((day) => (
          <tr key={day.date}>
            <th scope="row">{day.label}</th>
            <td>{formatCm(day.snowfall_cm) ?? '–'}</td>
            <td>
              {formatTemp(day.high_c) ?? '–'} / {formatTemp(day.low_c) ?? '–'}
            </td>
            <td>{formatWind(day.peak_wind_kmh) ?? '–'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function Source({ resort }) {
  const report = resort.latest_report
  const reportLink = resort.report_url ?? resort.website_url
  const stale = report && reportIsStale(report)
  return (
    <footer className="panel-source">
      {report ? (
        <p className={stale ? 'is-stale' : undefined}>
          Snow report from{' '}
          {reportLink ? <a href={reportLink}>{resort.name}'s website</a> : `${resort.name}'s website`}
          {report.reported_at && `, dated ${formatReportDate(report.reported_at)}`}, checked{' '}
          {formatReportTime(report.scraped_at)}.
          {stale && ' It may be out of date.'}
        </p>
      ) : (
        <p>No snow report yet. Weather is from Open-Meteo.</p>
      )}
      {resort.weather && (
        <p>
          Weather from <a href="https://open-meteo.com/">Open-Meteo</a>, for{' '}
          {formatReportTime(resort.weather.valid_at)}.
        </p>
      )}
    </footer>
  )
}

// refreshedAt changes when App reloads the list; the panel then reloads its detail too,
// so the forecast and hours don't fall behind the list.
// Getting there, once location is on: the road route's time and distance when it has
// arrived, else the drive time from the list (or the straight-line fallback)
function Trip({ distance, route }) {
  const trip = route ?? distance
  const text = tripText(trip)
  if (!text) return null
  return (
    <div className="trip">
      <p className="trip__main">{text}</p>
      {trip.minutes != null && <p className="trip__note">Estimated drive time. Traffic isn’t counted.</p>}
    </div>
  )
}

export function ResortPanel({ slug, summary, refreshedAt, distance, route, onClose, onHome }) {
  const [detail, setDetail] = useState(null)
  const [error, setError] = useState(null)
  const [attempt, setAttempt] = useState(0)
  const headingRef = useRef(null)
  const retry = () => {
    setError(null)
    setAttempt((n) => n + 1)
  }

  // App renders the panel with key={slug}, so each resort starts with fresh state
  useEffect(() => {
    let current = true // ignore a response that arrives after the panel closed
    fetchResort(slug)
      .then((data) => {
        if (!current) return
        setDetail(data)
        setError(null)
      })
      .catch((e) => current && setError(e))
    return () => {
      current = false
    }
  }, [slug, attempt, refreshedAt])

  // Move keyboard and screen-reader focus to the panel's heading when it opens,
  // and again if it turns into "Resort not found" (a different heading element)
  const notFound = error instanceof NotFoundError
  useEffect(() => {
    headingRef.current?.focus()
  }, [slug, notFound])

  // The top row of the sky header: back to the list, and the logo
  const topRow = (
    <div className="sky__top">
      <button type="button" className="back-button" onClick={onClose}>
        All resorts
      </button>
      <SiteLogo onHome={onHome ?? onClose} />
    </div>
  )

  if (notFound) {
    return (
      <section className="panel">
        <SkyHeader className="sky--panel">
          {topRow}
          <h2 ref={headingRef} tabIndex={-1} className="panel__plain-title">Resort not found</h2>
        </SkyHeader>
        <div className="panel__body">
          <p>snowbelt has no resort called “{slug}”. Pick one from the list or the map.</p>
        </div>
      </section>
    )
  }

  // Show what the list already knows straight away; the detail call adds the rest
  const resort = detail ?? summary
  if (!resort) {
    return (
      <section className="panel">
        <SkyHeader className="sky--panel">{topRow}</SkyHeader>
        <div className="panel__body">
          {error ? <ErrorNote onRetry={retry} /> : <LoadingInline />}
        </div>
      </section>
    )
  }

  const report = resort.latest_report
  const weather = resort.weather
  const snowfall24h = summary?.snowfall_24h_cm
  const stale = report && reportIsStale(report)
  const weatherOld = weather && weatherIsStale(weather)
  const status = statusOf(resort)

  return (
    <section className={stale ? 'panel is-stale' : 'panel'} aria-labelledby="panel-title">
      <SkyHeader className="sky--panel">
        {topRow}
        <h2 id="panel-title" ref={headingRef} tabIndex={-1}>
          {/* Snow on the letters from the snow that fell in 24 h; none when not reported */}
          <SnowyName name={resort.name} cm={snowfall24h} open={status === 'open'} />
        </h2>
        <StatusSign status={status} />
      </SkyHeader>

      <div className="panel__body">
        <Trip distance={distance} route={route} />

        {report ? (
          <>
            <dl className="facts">
              <Fact label="Runs open" value={formatCount(report.runs_open, report.runs_total)} />
              <Fact label="Lifts open" value={formatCount(report.lifts_open, report.lifts_total)} />
            </dl>
            <h3>Snow</h3>
            <dl className="facts">
              <Fact label="Base depth" value={formatCm(report.base_depth_cm)} />
              <Fact label="New snow, 24 h" value={formatCm(report.new_snow_24h_cm)} />
              <Fact label="New snow, 7 days" value={formatCm(report.new_snow_7d_cm)} />
              {snowfall24h !== undefined && (
                <Fact label="Snowfall here, 24 h" value={formatCm(snowfall24h)} />
              )}
            </dl>
          </>
        ) : (
          <>
            <p className="no-report">No snow report yet. Weather is from Open-Meteo.</p>
            {snowfall24h !== undefined && (
              <dl className="facts">
                <Fact label="Snowfall here, 24 h" value={formatCm(snowfall24h)} />
              </dl>
            )}
          </>
        )}

        <h3>{weatherOld ? `Latest weather, ${formatClock(weather.valid_at)}` : 'Weather now'}</h3>
        {weather ? (
          <dl className="facts">
            <Fact label="Temperature" value={formatTemp(weather.temperature_c)} />
            <Fact label="Wind" value={formatWind(weather.wind_kmh)} />
            <Fact
              label={weatherOld ? 'Snowfall that hour' : 'Snowfall this hour'}
              value={formatCm(weather.snowfall_cm)}
            />
          </dl>
        ) : (
          <p className="muted">No weather data yet.</p>
        )}

        <h3>Next 3 days</h3>
        {detail ? (
          <Forecast forecast={detail.forecast} />
        ) : error ? (
          <ErrorNote onRetry={retry} />
        ) : (
          <LoadingInline />
        )}

        {detail && (
          <>
            <h3>Hours and prices</h3>
            <p className={detail.hours_text ? undefined : 'muted'}>
              {detail.hours_text ?? 'Hours not listed yet. Check the resort’s website.'}
            </p>
            {detail.notes && <p>{detail.notes}</p>}
            <ul className="panel-links">
              {detail.website_url && (
                <li>
                  <a href={detail.website_url}>{detail.name} website</a>
                </li>
              )}
              {detail.pricing_url && (
                <li>
                  <a href={detail.pricing_url}>Lift ticket prices</a>
                </li>
              )}
            </ul>
          </>
        )}

        <Source resort={resort} />
      </div>
    </section>
  )
}

function ErrorNote({ onRetry }) {
  return (
    <div className="error-note" role="alert">
      <p>Can’t load this resort right now. Check your connection, then try again.</p>
      <button type="button" onClick={onRetry}>
        Try again
      </button>
    </div>
  )
}
