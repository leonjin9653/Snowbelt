import { useEffect, useRef, useState } from 'react'
import { fetchResort, NotFoundError } from '../api.js'
import { factsFor } from '../data/resortFacts.js'
import { weatherHeading } from '../lib/format.js'
import { tripText } from '../lib/distance.js'
import { listStatus } from '../lib/listStatus.js'
import { ErrorNote } from './resort/ErrorNote.jsx'
import { Forecast } from './resort/Forecast.jsx'
import { ReportFacts } from './resort/ReportFacts.jsx'
import { ReportNote } from './resort/ReportNote.jsx'
import { Source } from './resort/Source.jsx'
import { VisitFacts } from './resort/VisitFacts.jsx'
import { WeatherFacts } from './resort/WeatherFacts.jsx'
import { CheckFirst } from './CheckFirst.jsx'
import { LoadingRows } from './LoadingRows.jsx'
import { StatusSign } from './Sign.jsx'
import { SiteLogo } from './SiteLogo.jsx'
import { SkyHeader } from './SkyHeader.jsx'
import { SnowyName } from './SnowyName.jsx'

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

// refreshedAt changes when App reloads the list; the panel then reloads its detail too,
// so the forecast and hours don't fall behind the list.
export function ResortPanel({ slug, summary, refreshedAt, distance, route, onClose, onHome }) {
  const [detail, setDetail] = useState(null)
  const [error, setError] = useState(null)
  const [attempt, setAttempt] = useState(0)
  const [trying, setTrying] = useState(false)
  const headingRef = useRef(null)
  const retry = () => {
    setTrying(true)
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
      .finally(() => current && setTrying(false))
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
        Back to list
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
          {error ? <ErrorNote onRetry={retry} trying={trying} /> : <LoadingRows />}
        </div>
      </section>
    )
  }

  const report = resort.latest_report
  const weather = resort.weather
  const snowfall24h = summary?.snowfall_24h_cm
  const facts = factsFor(slug)
  const held = Boolean(facts?.reportNote)
  const status = listStatus(resort)

  return (
    <section className="panel" aria-labelledby="panel-title">
      <SkyHeader className="sky--panel">
        {topRow}
        <h2 id="panel-title" ref={headingRef} tabIndex={-1}>
          {/* Snow on the letters from the snow that fell in 24 h; none when not reported */}
          <SnowyName name={resort.name} cm={snowfall24h} open={status === 'open'} />
        </h2>
        <StatusSign status={status} />
      </SkyHeader>

      <div className="panel__body">
        <ReportNote note={facts?.reportNote} reportUrl={facts?.reportUrl} />
        <ReportFacts report={report} snowfall24h={snowfall24h} explained={held} compact />

        <Trip distance={distance} route={route} />
        {facts && (
          <p className="panel__page-link">
            <a href={`/resorts/${slug}`}>
              Full page<span className="visually-hidden"> for {resort.name}</span>
            </a>
            : hour-by-hour forecast, nearby hills and drive times
          </p>
        )}

        <h3>{weatherHeading(weather)}</h3>
        <WeatherFacts weather={weather} />

        <h3>Next 3 days</h3>
        {detail ? (
          <Forecast forecast={detail.forecast} fetchedAt={detail.forecast_fetched_at} />
        ) : error ? (
          <ErrorNote onRetry={retry} trying={trying} />
        ) : (
          <LoadingRows />
        )}

        {detail && (
          <>
            <h3>Hours and prices</h3>
            {facts && <VisitFacts facts={facts} />}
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
        <CheckFirst />
      </div>
    </section>
  )
}
