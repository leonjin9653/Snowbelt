// Plain functions that turn API data into what the page shows.
// No React in here, so they're easy to test and reuse on the resort pages later.

import { distanceRank } from './distance.js'

export const TIME_ZONE = 'America/Toronto'
export const STALE_AFTER_HOURS = 36
// Observations arrive hourly; two hours without one means the weather job is behind
export const WEATHER_STALE_AFTER_HOURS = 2

const HOUR_MS = 60 * 60 * 1000
const DAY_MS = 24 * HOUR_MS

// One of: 'open', 'closed', 'unknown' (report exists, status unclear),
// 'stale' (report too old to trust) or 'none' (no report yet)
export function statusOf(resort, now = new Date()) {
  const report = resort.latest_report
  if (!report) return 'none'
  if (reportIsStale(report, now)) return 'stale'
  return report.status
}

export const STATUS_LABELS = {
  open: 'Open',
  closed: 'Closed',
  unknown: 'Status not reported',
  stale: 'Report out of date',
  none: 'No report yet',
  paused: 'Report paused',
  held: 'Report on their site',
}

// Hills whose report snowbelt doesn't read (Blue Mountain D10, Horseshoe D27; they
// have a reportNote). Their last report is never shown as today's: 'paused' when we
// still hold an old one, 'held' when we have none.
export function heldStatusOf(resort, held, now = new Date()) {
  if (!held) return statusOf(resort, now)
  return resort.latest_report ? 'paused' : 'held'
}

// "Last report: Open, Dec 29" for a paused hill's header
export function lastReportText(report) {
  return `Last report: ${STATUS_LABELS[report.status]}, ${dayFormat.format(new Date(report.scraped_at))}`
}

// Open resorts first, then nearest first when we know distances (D19, D7), then A–Z.
// `distances` is {slug: {minutes, km}} or null. Ranking comes later; this is only an order.
export function sortResorts(resorts, now = new Date(), distances = null) {
  const rank = (r) => distanceRank(distances?.[r.slug])
  return [...resorts].sort((a, b) => {
    const aOpen = statusOf(a, now) === 'open' ? 0 : 1
    const bOpen = statusOf(b, now) === 'open' ? 0 : 1
    if (aOpen !== bOpen) return aOpen - bOpen
    if (distances) {
      const diff = rank(a) - rank(b)
      if (diff) return diff // Infinity - Infinity is NaN, which is falsy: falls through
    }
    return a.name.localeCompare(b.name)
  })
}

// "5 of 12 hills open today", counted from the live data (the list's sky header)
export function openCountText(resorts, now = new Date()) {
  const open = resorts.filter((r) => statusOf(r, now) === 'open').length
  if (open === 0) return 'No hills open today'
  return `${open} of ${resorts.length} hills open today`
}

const clockFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: TIME_ZONE,
  hour: 'numeric',
  minute: '2-digit',
})
const dayFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: TIME_ZONE,
  month: 'short',
  day: 'numeric',
})
// en-CA formats dates as YYYY-MM-DD, handy as a key for "which Toronto day"
const dateKeyFormat = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE })
const weekdayFormat = new Intl.DateTimeFormat('en-US', { timeZone: TIME_ZONE, weekday: 'long' })

const hourFormat = new Intl.DateTimeFormat('en-US', { timeZone: TIME_ZONE, hour: 'numeric' })

// "6 am", "12 pm" for one hour of the forecast, in Toronto time
export function formatHour(iso) {
  return hourFormat.format(new Date(iso)).replace('AM', 'am').replace('PM', 'pm')
}

export function torontoDateKey(date) {
  return dateKeyFormat.format(date)
}

// '2027-03-13' -> '2027-03-14'. Works on the calendar date itself, so a DST change
// (a 23 or 25 hour day) can't skip or repeat a day the way "now + 24 h" can.
export function nextDateKey(key) {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10)
}

// '2026-12-29' -> "Dec 29, 2026". A plain date, so no time zone can move it.
export function formatDateKey(key) {
  return new Date(`${key}T00:00:00Z`).toLocaleDateString('en-US', {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

// Whole Toronto calendar days from `date` to `now` (0 = same day, 1 = yesterday)
function torontoDaysBetween(date, now) {
  const toUtcDay = (key) => Date.parse(`${key}T00:00:00Z`)
  return Math.round((toUtcDay(torontoDateKey(now)) - toUtcDay(torontoDateKey(date))) / DAY_MS)
}

function clock(date) {
  return clockFormat.format(date).replace('AM', 'am').replace('PM', 'pm')
}

export function timeAgo(date, now) {
  const minutes = Math.floor((now - date) / 60000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 48) return `${hours} h ago`
  return `${Math.floor(hours / 24)} days ago`
}

// "7:40 am, 3 h ago" today; "Dec 23, 7:40 am, 2 days ago" on an earlier day
export function formatReportTime(iso, now = new Date()) {
  return `${formatClock(iso, now)}, ${timeAgo(new Date(iso), now)}`
}

export function isStale(iso, now = new Date()) {
  return now - new Date(iso) > STALE_AFTER_HOURS * HOUR_MS
}

// A report is out of date when we last read it over 36 h ago, or when the resort's
// own page carries a date from before yesterday (we keep reading a page nobody updates).
// reported_at is a date only (midnight Toronto), so it's compared by calendar day.
export function reportIsStale(report, now = new Date()) {
  if (isStale(report.scraped_at, now)) return true
  return report.reported_at != null && torontoDaysBetween(new Date(report.reported_at), now) >= 2
}

// "Dec 26" for the date printed on the resort's page
export function formatReportDate(iso) {
  return dayFormat.format(new Date(iso))
}

// The latest weather hour is too old to call "now"
export function weatherIsStale(weather, now = new Date()) {
  return now - new Date(weather.valid_at) > WEATHER_STALE_AFTER_HOURS * HOUR_MS
}

// The heading over the latest weather: `label` ("Weather now"), or the hour it's
// from when it's too old to call now
export function weatherHeading(weather, label = 'Weather now', now = new Date()) {
  return weather && weatherIsStale(weather, now)
    ? `Latest weather, ${formatClock(weather.valid_at, now)}`
    : label
}

// "3:00 pm" today, "Dec 26, 3:00 pm" on an earlier day
export function formatClock(iso, now = new Date()) {
  const date = new Date(iso)
  if (torontoDateKey(date) === torontoDateKey(now)) return clock(date)
  return `${dayFormat.format(date)}, ${clock(date)}`
}

// Snowfall in the latest hour (cm) -> how hard the map's snow falls, or null for none
export function snowIntensity(cm) {
  if (cm == null || cm <= 0) return null
  if (cm < 0.5) return 'light'
  if (cm < 2) return 'moderate'
  return 'heavy'
}

// Centimetres for display: one decimal under 10 cm, whole numbers above. null stays null.
export function formatCm(cm) {
  if (cm == null) return null
  const rounded = cm < 10 ? Math.round(cm * 10) / 10 : Math.round(cm)
  return `${rounded} cm`
}

// Uses a real minus sign (−), which lines up with the digits better than a hyphen
export function formatTemp(c) {
  if (c == null) return null
  const rounded = Math.round(c) || 0 // Math.round(-0.4) is -0; show 0
  return `${rounded < 0 ? '−' : ''}${Math.abs(rounded)}°C`
}

export function formatWind(kmh) {
  return kmh == null ? null : `${Math.round(kmh)} km/h`
}

// "14 of 20" or null when either number is missing
export function formatCount(open, total) {
  if (open == null || total == null) return null
  return `${open} of ${total}`
}

function maxOf(values) {
  const known = values.filter((v) => v != null)
  return known.length ? Math.max(...known) : null
}
function minOf(values) {
  const known = values.filter((v) => v != null)
  return known.length ? Math.min(...known) : null
}
function sumOf(values) {
  const known = values.filter((v) => v != null)
  return known.length ? known.reduce((a, b) => a + b, 0) : null
}

// Hourly forecast -> one summary per Toronto calendar day (up to `days` of them).
// The forecast starts at the current hour, so today's summary covers only what's left of it.
export function dailySummaries(forecast, now = new Date(), days = 3) {
  return forecastDays(forecast, now, days).map(({ hours: _hours, ...summary }) => summary)
}

// The same summaries, each with its own hours, for the resort page's hour-by-hour view
export function forecastDays(forecast, now = new Date(), days = 3) {
  const byDay = new Map()
  for (const hour of forecast) {
    const key = torontoDateKey(new Date(hour.valid_at))
    if (!byDay.has(key)) byDay.set(key, [])
    byDay.get(key).push(hour)
  }

  const todayKey = torontoDateKey(now)
  const tomorrowKey = nextDateKey(todayKey)

  return [...byDay.entries()].slice(0, days).map(([key, hours]) => {
    let label = weekdayFormat.format(new Date(hours[0].valid_at))
    if (key === todayKey) label = 'Rest of today'
    else if (key === tomorrowKey) label = 'Tomorrow'
    return {
      date: key,
      label,
      snowfall_cm: sumOf(hours.map((h) => h.snowfall_cm)),
      high_c: maxOf(hours.map((h) => h.temperature_c)),
      low_c: minOf(hours.map((h) => h.temperature_c)),
      peak_wind_kmh: maxOf(hours.map((h) => h.wind_kmh)),
      hours,
    }
  })
}
