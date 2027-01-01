// What a hill's collected history says (GET /resorts/<slug>/history): the open-day
// record, what changed since yesterday, a guess at the snow surface, and the shape of the
// season chart. Facts and estimates only; it never says which hill is better.
import { formatCm, formatHour, formatTemp, nextDateKey, TIME_ZONE, torontoDateKey } from './format.js'

const HOUR_MS = 60 * 60 * 1000
// The season section stays hidden until there's this much to show
const ENOUGH_DAYS = 7

// Days whose report said clearly open or closed
const reported = (days) => days.filter((d) => d.status === 'open' || d.status === 'closed')

export function hasEnoughHistory(days) {
  return reported(days).length >= ENOUGH_DAYS
}

// '2026-12-25' -> "Dec 25"
export function shortDate(key) {
  return new Date(`${key}T00:00:00Z`).toLocaleDateString('en-US', {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
  })
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`

// "Reported open on 5 of 8 days since Dec 22." Days with no report, or an unclear one,
// aren't counted as closed; if there are any, it says so.
export function openDayRecord(days) {
  const known = reported(days)
  if (known.length === 0) return null
  const open = known.filter((d) => d.status === 'open').length
  const since = shortDate(known[0].date)
  const all = seasonDays(known).length === known.length ? 'days' : 'days with a clear report'
  if (open === 0) return `Not reported open on any of ${known.length} ${all} since ${since}.`
  return `Reported open on ${open} of ${known.length} ${all} since ${since}.`
}

// One sentence comparing `report` (the one the page shows) with yesterday's, or null when
// there's nothing sure to say. Only an open report from today counts, and only one read
// after 10 am: before that a hill's page can still show last night's numbers.
const SETTLED_HOUR = 10
const hourFormat = new Intl.DateTimeFormat('en-US', { timeZone: TIME_ZONE, hour: 'numeric', hourCycle: 'h23' })

export function sinceYesterday(days, report, now = new Date()) {
  if (report?.status !== 'open') return null
  const today = torontoDateKey(now)
  const isToday = (iso) => torontoDateKey(new Date(iso)) === today
  if (!isToday(report.scraped_at) || (report.reported_at && !isToday(report.reported_at))) return null
  if (Number(hourFormat.format(new Date(report.scraped_at))) < SETTLED_HOUR) return null
  const yesterday = days.find((d) => nextDateKey(d.date) === today)
  if (yesterday?.status === 'closed') return 'Open today, after being closed yesterday.'
  if (yesterday?.status !== 'open') return null

  const change = (key) => (report[key] == null || yesterday[key] == null ? 0 : report[key] - yesterday[key])
  const count = (n, word) => n && `${plural(Math.abs(n), n > 0 ? `more ${word}` : `fewer ${word}`)} open`
  const base = change('base_depth_cm')
  const parts = [
    count(change('runs_open'), 'run'),
    count(change('lifts_open'), 'lift'),
    base && `base ${base > 0 ? 'up' : 'down'} ${Math.abs(base)} cm`,
  ].filter(Boolean)
  if (parts.length === 0) return 'Same runs, lifts and base as yesterday.'
  return `Since yesterday: ${parts.join(', ')}.`
}

// ---------- Surface guess ----------
// From temperatures, rain and snowfall over the last 48 h. Snow that thaws or gets rained
// on and then freezes turns hard; new snow on top softens it, and so do a couple of warm
// hours. Returns {label, reason}, or
// null when too much of the weather is missing to say.
const THAW_C = 1 // a little above zero, so a brief touch of 0 °C doesn't count
const FROZEN_C = -0.5 // shown as −1°C or colder, so "froze" never sits beside "0°C"
const WARM_NOW_C = 0.5 // shown as 1°C or warmer, so the label always agrees with the number beside it
const THAW_HOURS = 2 // and as many hours below FROZEN_C to call it frozen again
const FRESH_CM = 5
const DUSTING_CM = 1
const RAIN_MM = 1

const sum = (hours, key) => hours.reduce((total, h) => total + (h[key] ?? 0), 0)

// "9 am today" or "4 pm on Dec 31"
function hourAndDay(iso, now) {
  const day = torontoDateKey(new Date(iso))
  return `${formatHour(iso)} ${day === torontoDateKey(now) ? 'today' : `on ${shortDate(day)}`}`
}

export function surfaceGuess(hours, now = new Date()) {
  const known = (hours ?? []).filter((h) => h.temperature_c != null)
  const latest = known.at(-1)
  if (known.length < 36 || now - new Date(latest.valid_at) > 3 * HOUR_MS) return null

  // Precipitation with no snow in it is rain, even below zero: freezing rain is the iciest
  const isRain = (h) => h.snowfall_cm === 0 && h.precipitation_mm > 0
  const rained = sum(known.filter(isRain), 'precipitation_mm') >= RAIN_MM
  const warm = known.filter((h) => h.temperature_c >= THAW_C)
  const thawed = warm.length >= THAW_HOURS
  const nowText = formatTemp(latest.temperature_c)

  if (latest.temperature_c >= WARM_NOW_C) {
    // The first warm hour after a freeze doesn't soften the snow yet, unless it rained
    const frozen = known.findLast((h) => h.temperature_c <= FROZEN_C)
    const since = frozen ? known.filter((h) => h.valid_at > frozen.valid_at) : known
    const warmHours = since.filter((h) => h.temperature_c >= WARM_NOW_C).length
    if (frozen && warmHours < THAW_HOURS && !since.some(isRain)) {
      const cold = known.findLast((h) => h.temperature_c < 0)
      return {
        label: 'Starting to soften',
        reason: `It was below freezing until ${hourAndDay(cold.valid_at, now)}, and it’s ${nowText} now.`,
      }
    }
    return {
      label: 'Soft or wet snow',
      reason: rained ? `It’s ${nowText}, and it has rained in the last 48 hours.` : `It’s ${nowText} at the hill.`,
    }
  }
  if (thawed || rained) {
    const last = known.findLast((h) => h.temperature_c >= THAW_C || (rained && isRain(h)))
    const after = known.filter((h) => h.valid_at > last.valid_at)
    const icyRain = last.temperature_c < 0 // it was still raining, and already below zero
    if (!icyRain && after.filter((h) => h.temperature_c <= FROZEN_C).length < THAW_HOURS) {
      return { label: 'Soft or wet snow', reason: `It’s around freezing, after ${rained ? 'rain' : 'a thaw'}.` }
    }
    const when = hourAndDay(last.valid_at, now)
    const story = icyRain
      ? `Freezing rain fell until ${when}`
      : rained
        ? `It rained, then froze after ${when}`
        : `It was above freezing until ${when}`
    const froze = `${story}, and it’s ${nowText} now`
    const fresh = sum(after, 'snowfall_cm')
    if (fresh >= FRESH_CM) return { label: 'New snow on a firm base', reason: `${froze}, with ${formatCm(fresh)} of snow since.` }
    if (fresh >= DUSTING_CM) return { label: 'Firm, with a little new snow', reason: `${froze}, with ${formatCm(fresh)} of snow since.` }
    return { label: 'Firm, maybe icy', reason: `${froze}.` }
  }
  const fresh = sum(known, 'snowfall_cm')
  // An hour or two just above zero isn't a thaw, but "no thaw" would be too sure
  const thaw = known.some((h) => h.temperature_c > 0) ? 'little or no thaw' : 'no thaw'
  if (fresh >= FRESH_CM) return { label: 'Fresh, soft snow', reason: `${formatCm(fresh)} of snow in 48 hours, with ${thaw}.` }
  return { label: 'Packed snow', reason: `Little new snow and ${thaw} in the last 48 hours.` }
}

// ---------- The season chart ----------
// Every calendar day from the first report to the last day, so a day with no data
// leaves a gap instead of closing up
export function seasonDays(days) {
  const first = days.find((d) => d.status != null)
  if (!first) return []
  const byDate = new Map(days.map((d) => [d.date, d]))
  const all = []
  for (let key = first.date; key <= days.at(-1).date; key = nextDateKey(key)) {
    all.push(byDate.get(key) ?? { date: key, status: null, base_depth_cm: null, snowfall_cm: null, partial: true })
  }
  return all
}

// Base depth counts only on open days: a closed hill can post a depth from last week,
// or 0 while its snow guns run
export const openBase = (day) => (day.status === 'open' ? day.base_depth_cm : null)

// A round top for the axis: 20, 40, 60, 120… always at or above the biggest value
export function niceMax(values, least) {
  const biggest = Math.max(least, ...values.filter((v) => v != null))
  const power = 10 ** Math.floor(Math.log10(biggest))
  return [1, 1.2, 1.6, 2, 3, 4, 5, 6, 8, 10].map((n) => Math.round(n * power * 10) / 10).find((n) => n >= biggest)
}

// Runs of neighbouring days that have a value, as [index, value] points: the line breaks
// wherever a day is missing
export function lineParts(values) {
  const parts = []
  values.forEach((value, i) => {
    if (value == null) return
    if (i > 0 && values[i - 1] != null) parts.at(-1).push([i, value])
    else parts.push([[i, value]])
  })
  return parts
}

// "Dec 27: open, 21 runs and 8 lifts, 25 cm base, no snowfall"
export function describeDay(day) {
  const status = { open: 'open', closed: 'closed', unknown: 'status not reported' }[day.status] ?? 'no report'
  const parts = [status]
  if (day.status === 'open') {
    const counts = [
      day.runs_open != null && plural(day.runs_open, 'run'),
      day.lifts_open != null && plural(day.lifts_open, 'lift'),
    ].filter(Boolean)
    if (counts.length) parts.push(counts.join(' and '))
    if (day.base_depth_cm != null) parts.push(`${day.base_depth_cm} cm base`)
  }
  if (day.snowfall_cm != null) {
    const snow = day.snowfall_cm < 0.05 ? 'no snowfall' : `${formatCm(day.snowfall_cm)} of snowfall`
    parts.push(day.partial ? `${snow} in the hours we have` : snow)
  }
  return `${shortDate(day.date)}: ${parts.join(', ')}`
}
