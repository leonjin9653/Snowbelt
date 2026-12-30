// What a hill's collected history says (GET /resorts/<slug>/history): the open-day
// record, what changed since yesterday, a guess at the snow surface, and the shape of the
// season chart. Facts and estimates only; it never says which hill is better.
import { formatCm, formatHour, formatTemp, nextDateKey, torontoDateKey } from './format.js'

const HOUR_MS = 60 * 60 * 1000
// The season section stays hidden until there's this much to show
const ENOUGH_DAYS = 7

const reported = (days) => days.filter((d) => d.status != null)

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

// "Reported open on 5 of 8 days since Dec 22." Days with no report aren't counted as
// closed; if there are any, it says so.
export function openDayRecord(days) {
  const known = reported(days)
  if (known.length === 0) return null
  const open = known.filter((d) => d.status === 'open').length
  const since = shortDate(known[0].date)
  const all = seasonDays(known).length === known.length ? 'days' : 'days with a report'
  if (open === 0) return `Not reported open on any of ${known.length} ${all} since ${since}.`
  return `Reported open on ${open} of ${known.length} ${all} since ${since}.`
}

// One sentence comparing today's report with yesterday's, or null when there isn't one of
// each, or neither day was open (nothing a skier would act on)
export function sinceYesterday(days, now = new Date()) {
  const today = days.at(-1)
  const yesterday = days.at(-2)
  if (!today?.status || !yesterday?.status) return null
  if (today.date !== torontoDateKey(now) || nextDateKey(yesterday.date) !== today.date) return null
  if (today.status === 'open' && yesterday.status === 'closed') return 'Open today, after being closed yesterday.'
  if (today.status === 'closed' && yesterday.status === 'open') return 'Closed today, after being open yesterday.'
  if (today.status !== 'open' || yesterday.status !== 'open') return null

  const change = (key) => (today[key] == null || yesterday[key] == null ? 0 : today[key] - yesterday[key])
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
// From temperatures and snowfall over the last 48 h. Snow that thaws and freezes again
// turns hard; new snow on top softens it. Returns {label, reason}, or null when too much
// of the weather is missing to say.
const THAW_C = 1 // a little above zero, so a brief touch of 0 °C doesn't count
const THAW_HOURS = 2
const FRESH_CM = 5
const DUSTING_CM = 1
const RAIN_MM = 1

const sum = (hours, key) => hours.reduce((total, h) => total + (h[key] ?? 0), 0)

export function surfaceGuess(hours, now = new Date()) {
  const known = (hours ?? []).filter((h) => h.temperature_c != null)
  const latest = known.at(-1)
  if (known.length < 36 || now - new Date(latest.valid_at) > 3 * HOUR_MS) return null

  const warm = known.filter((h) => h.temperature_c >= THAW_C)
  const rain = sum(warm.filter((h) => !h.snowfall_cm), 'precipitation_mm')
  const thawed = warm.length >= THAW_HOURS
  const nowText = formatTemp(latest.temperature_c)

  if (latest.temperature_c >= THAW_C) {
    return {
      label: 'Soft or wet snow',
      reason: rain >= RAIN_MM ? `It’s ${nowText}, and it has rained in the last 48 hours.` : `It’s ${nowText} at the hill.`,
    }
  }
  if (thawed) {
    const end = warm.at(-1).valid_at
    const fresh = sum(known.filter((h) => h.valid_at > end), 'snowfall_cm')
    const when = `${formatHour(end)}${torontoDateKey(new Date(end)) === torontoDateKey(now) ? ' today' : ` on ${shortDate(torontoDateKey(new Date(end)))}`}`
    const froze = `${rain >= RAIN_MM ? 'It rained, then froze' : 'It was above freezing'} ${rain >= RAIN_MM ? 'after' : 'until'} ${when}, and it’s ${nowText} now`
    if (fresh >= FRESH_CM) return { label: 'New snow on a firm base', reason: `${froze}, with ${formatCm(fresh)} of snow since.` }
    if (fresh >= DUSTING_CM) return { label: 'Firm, with a little new snow', reason: `${froze}, with ${formatCm(fresh)} of snow since.` }
    return { label: 'Firm, maybe icy', reason: `${froze}.` }
  }
  const fresh = sum(known, 'snowfall_cm')
  if (fresh >= FRESH_CM) return { label: 'Fresh, soft snow', reason: `${formatCm(fresh)} of snow in 48 hours, with no thaw.` }
  return { label: 'Packed snow', reason: 'No thaw and little new snow in the last 48 hours.' }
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
