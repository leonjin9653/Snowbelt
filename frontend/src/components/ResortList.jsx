import {
  formatClock,
  formatCm,
  formatCount,
  formatTemp,
  sortResorts,
  statusOf,
  weatherIsStale,
} from '../lib/format.js'
import { formatDistance } from '../lib/distance.js'
import { StatusSign } from './Sign.jsx'

// What a row says under the name: runs open, the temperature now, and snow in 24 h.
// "No report yet" is already on the sign, so it isn't repeated here.
function rowFacts(resort, distance) {
  const facts = []
  const away = formatDistance(distance)
  if (away) facts.push(away)
  const report = resort.latest_report
  const runs = report && formatCount(report.runs_open, report.runs_total)
  if (runs) facts.push(`${runs} runs`)

  const weather = resort.weather
  const temp = formatTemp(weather?.temperature_c)
  if (temp) {
    facts.push(weatherIsStale(weather) ? `${temp} at ${formatClock(weather.valid_at)}` : `${temp} now`)
  }

  // snowfall_24h_cm comes from our weather data (Open-Meteo), for every resort
  const fell = resort.snowfall_24h_cm
  if (fell === 0) facts.push('No snow in 24 h')
  else if (fell != null) facts.push(`${formatCm(fell)} fell in 24 h`)
  return facts
}

// What the line under the location button says for each step of useDistances
const LOCATION_NOTES = {
  locating: 'Finding you…',
  loading: 'Straight-line distances for now. Drive times are on the way…',
  drive: 'Nearest first, by drive time from you.',
  straight: 'Drive times aren’t available right now, so these are straight-line distances.',
  denied: 'Location is off, so resorts are sorted A–Z. You can allow it in your browser settings.',
  unavailable: 'Couldn’t get your location, so resorts are sorted A–Z.',
}

// Deliberately plain for now: the design session redoes this (D22)
function LocationControl({ status, onLocate }) {
  const busy = status === 'locating' || status === 'loading'
  return (
    <div className="locate">
      {status !== 'drive' && (
        <button type="button" className="locate__button" onClick={onLocate} disabled={busy}>
          Use my location
        </button>
      )}
      <p className="locate__note muted" role="status">
        {LOCATION_NOTES[status] ?? 'Sort by drive time. Your location is rounded to about 1 km and isn’t stored.'}
      </p>
    </div>
  )
}

export function ResortList({ resorts, onSelect, distances = null, locationStatus = 'idle', onLocate }) {
  if (resorts.length === 0) {
    return <p className="muted">No resorts to show right now. Check back later.</p>
  }
  return (
    <nav aria-label="Resorts">
      {onLocate && <LocationControl status={locationStatus} onLocate={onLocate} />}
      <ul className="resort-list">
        {sortResorts(resorts, undefined, distances).map((resort) => (
          <li key={resort.slug}>
            <button
              type="button"
              className="resort-row"
              onClick={() => onSelect(resort.slug)}
            >
              <span className="resort-row__name">{resort.name}</span>
              <StatusSign status={statusOf(resort)} />
              <span className="resort-row__facts">
                {rowFacts(resort, distances?.[resort.slug]).map((fact) => (
                  <span key={fact}>{fact}</span>
                ))}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </nav>
  )
}
