import {
  formatClock,
  formatCm,
  formatCount,
  formatTemp,
  openCountText,
  sortResorts,
  STATUS_LABELS,
  statusOf,
  weatherIsStale,
} from '../lib/format.js'
import { formatDistance } from '../lib/distance.js'
import { StatusDot } from './Sign.jsx'
import { SiteLogo } from './SiteLogo.jsx'
import { SkyHeader } from './SkyHeader.jsx'
import { ThemeSwitch } from './ThemeSwitch.jsx'

// The line under the name: status, runs open, the temperature now, and distance.
// The snow in 24 h has its own column on the right.
function rowFacts(resort, status, distance) {
  const facts = [STATUS_LABELS[status]]
  const report = resort.latest_report
  const runs = report && formatCount(report.runs_open, report.runs_total)
  if (runs) facts.push(`${runs} runs`)

  const weather = resort.weather
  const temp = formatTemp(weather?.temperature_c)
  if (temp) facts.push(weatherIsStale(weather) ? `${temp} at ${formatClock(weather.valid_at)}` : temp)

  const away = formatDistance(distance)
  if (away) facts.push(away)
  return facts.join(', ')
}

// snowfall_24h_cm comes from our weather data (Open-Meteo), for every resort.
// 0 is a real reading (no snow fell); null means we have no reading.
function Snow24h({ cm }) {
  const text = formatCm(cm)
  return (
    <span className={text ? 'resort-row__snow' : 'resort-row__snow is-missing'}>
      {text ?? 'Not reported'}
      <span className="visually-hidden"> new snow in 24 hours</span>
    </span>
  )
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

// The top of the list: sky, logo, light/dark switch and how many hills are open.
// It replaces the old bar across the top of the page (D23).
export function ListHeader({ resorts, onHome }) {
  return (
    <SkyHeader className="sky--list">
      <div className="sky__top">
        <SiteLogo onHome={onHome} />
        <ThemeSwitch />
      </div>
      {resorts?.length > 0 && <p className="sky__count">{openCountText(resorts)}</p>}
    </SkyHeader>
  )
}

export function ResortList({ resorts, onSelect, distances = null, locationStatus = 'idle', onLocate }) {
  if (resorts.length === 0) {
    return <p className="muted side__note">No resorts to show right now. Check back later.</p>
  }
  return (
    <nav aria-label="Resorts">
      {onLocate && <LocationControl status={locationStatus} onLocate={onLocate} />}
      {/* Screen readers hear "new snow in 24 hours" on each row instead */}
      <p className="resort-list__caption" aria-hidden="true">24 h snow</p>
      <ul className="resort-list">
        {sortResorts(resorts, undefined, distances).map((resort) => {
          const status = statusOf(resort)
          return (
            <li key={resort.slug}>
              <button
                type="button"
                className="resort-row"
                onClick={() => onSelect(resort.slug)}
              >
                <StatusDot status={status} />
                <span className="resort-row__name">{resort.name}</span>
                <span className="resort-row__facts">
                  {rowFacts(resort, status, distances?.[resort.slug])}
                </span>
                <Snow24h cm={resort.snowfall_24h_cm} />
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
