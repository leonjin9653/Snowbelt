import {
  formatClock,
  formatCm,
  formatCount,
  formatTemp,
  openCountText,
  sortResorts,
  STATUS_LABELS,
  weatherIsStale,
} from '../lib/format.js'
import { formatDistance } from '../lib/distance.js'
import { listStatus } from '../lib/listStatus.js'
import { CheckFirst } from './CheckFirst.jsx'
import { StatusDot } from './Sign.jsx'
import { SiteLogo } from './SiteLogo.jsx'
import { SkyHeader } from './SkyHeader.jsx'
import { ThemeSwitch } from './ThemeSwitch.jsx'

// The line under the name: status, runs open, the temperature now, and distance.
// The snow in 24 h has its own column on the right.
function rowFacts(resort, status, distance) {
  const facts = [STATUS_LABELS[status]]
  // An out-of-date report's numbers would read as today's
  const report = status === 'stale' ? null : resort.latest_report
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

// Once distances are on, one line says how the list is sorted
function SortNote({ status }) {
  if (status !== 'drive' && status !== 'straight' && status !== 'loading') return null
  return (
    <p className="resort-list__sort muted">
      {status === 'drive'
        ? 'Open hills first, then nearest by drive time.'
        : 'Open hills first, then nearest in a straight line.'}
    </p>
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

// What the dots mean, here and on the map, and what the numbers on the right are. The ring
// covers every hill without a clear report from today; its row says why. Screen readers
// skip this line: each row already says its status and "new snow in 24 hours" in words.
function ListCaption() {
  return (
    <div className="resort-list__caption" aria-hidden="true">
      <span className="legend">
        <span>
          <StatusDot status="open" /> Open
        </span>
        <span>
          <StatusDot status="closed" /> Closed
        </span>
        <span>
          <StatusDot status="none" /> Check their site
        </span>
      </span>
      <span className="resort-list__snow-label">24 h snow</span>
    </div>
  )
}

// `notice`: a line over the list when it couldn't be refreshed
export function ResortList({ resorts, onSelect, distances = null, locationStatus = 'idle', notice }) {
  if (resorts.length === 0) {
    return <p className="muted side__note">No resorts to show right now. Check back later.</p>
  }
  return (
    <>
      <nav aria-label="Resorts">
        {notice && <p className="resort-list__notice" role="status">{notice}</p>}
        <SortNote status={locationStatus} />
        <ListCaption />
        <ul className="resort-list">
          {sortResorts(resorts, undefined, distances).map((resort) => {
            const status = listStatus(resort)
            return (
              <li key={resort.slug}>
                <button
                  type="button"
                  className="resort-row"
                  data-slug={resort.slug}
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
        <p className="resort-list__pages">
          <a href="/resorts">All resort pages</a>
        </p>
      </nav>
      <CheckFirst />
    </>
  )
}
