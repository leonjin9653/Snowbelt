import { describe, expect, it } from 'vitest'
import {
  dailySummaries,
  forecastAgeText,
  forecastDays,
  formatHour,
  formatCm,
  formatCount,
  formatReportTime,
  formatTemp,
  formatClock,
  heldStatusOf,
  isStale,
  nextDateKey,
  openCountText,
  reportIsStale,
  snowIntensity,
  sortResorts,
  statusOf,
  weatherIsStale,
} from './format.js'

// December in Toronto is UTC-5, so 12:40 UTC = 7:40 am Toronto
const NOW = new Date('2026-12-26T15:40:00Z') // 10:40 am Toronto

describe('formatReportTime', () => {
  it('shows the Toronto clock time and how long ago, for today', () => {
    expect(formatReportTime('2026-12-26T12:40:00Z', NOW)).toBe('7:40 am, 3 h ago')
  })

  it('adds the date when the report is from an earlier Toronto day', () => {
    expect(formatReportTime('2026-12-24T22:15:00Z', NOW)).toBe('Dec 24, 5:15 pm, 41 h ago')
  })

  it('treats 1 am UTC as the previous evening in Toronto', () => {
    // 01:00 UTC Dec 26 = 8:00 pm Dec 25 in Toronto, a different day from NOW
    expect(formatReportTime('2026-12-26T01:00:00Z', NOW)).toBe('Dec 25, 8:00 pm, 14 h ago')
  })

  it('says minutes and "just now" for fresh reports', () => {
    expect(formatReportTime('2026-12-26T15:10:00Z', NOW)).toBe('10:10 am, 30 min ago')
    expect(formatReportTime('2026-12-26T15:40:00Z', NOW)).toBe('10:40 am, just now')
  })

  it('switches to days after 48 hours', () => {
    expect(formatReportTime('2026-12-22T15:40:00Z', NOW)).toBe('Dec 22, 10:40 am, 4 days ago')
  })
})

describe('isStale', () => {
  it('is false up to 36 hours and true after', () => {
    expect(isStale('2026-12-25T03:40:00Z', NOW)).toBe(false) // exactly 36 h
    expect(isStale('2026-12-25T03:39:00Z', NOW)).toBe(true)
  })
})

describe('reportIsStale', () => {
  const report = (scraped_at, reported_at = null) => ({ scraped_at, reported_at })

  it('is stale when we last read the page over 36 h ago', () => {
    expect(reportIsStale(report('2026-12-26T12:40:00Z'), NOW)).toBe(false)
    expect(reportIsStale(report('2026-12-24T12:40:00Z'), NOW)).toBe(true)
  })

  it("is stale when the resort's own date is from before yesterday", () => {
    const fresh = '2026-12-26T12:40:00Z'
    // reported_at is midnight Toronto (05:00 UTC in December)
    expect(reportIsStale(report(fresh, '2026-12-26T05:00:00Z'), NOW)).toBe(false) // today
    expect(reportIsStale(report(fresh, '2026-12-25T05:00:00Z'), NOW)).toBe(false) // yesterday
    expect(reportIsStale(report(fresh, '2026-12-24T05:00:00Z'), NOW)).toBe(true) // 2 days
  })
})

describe('weatherIsStale', () => {
  it('is false up to 2 hours and true after', () => {
    expect(weatherIsStale({ valid_at: '2026-12-26T13:40:00Z' }, NOW)).toBe(false)
    expect(weatherIsStale({ valid_at: '2026-12-26T13:00:00Z' }, NOW)).toBe(true)
  })
})

describe('formatClock', () => {
  it('shows only the time today and adds the date otherwise', () => {
    expect(formatClock('2026-12-26T13:00:00Z', NOW)).toBe('8:00 am')
    expect(formatClock('2026-12-25T20:00:00Z', NOW)).toBe('Dec 25, 3:00 pm')
  })
})

describe('nextDateKey', () => {
  it('adds one calendar day across month, year and DST changes', () => {
    expect(nextDateKey('2026-12-31')).toBe('2027-01-01')
    expect(nextDateKey('2027-02-28')).toBe('2027-03-01')
    expect(nextDateKey('2027-03-13')).toBe('2027-03-14') // clocks spring forward on the 14th
  })
})

describe('sortResorts', () => {
  const fresh = '2026-12-26T12:40:00Z'
  const resort = (name, status, scraped_at = fresh) => ({
    name,
    slug: name,
    latest_report: status ? { status, scraped_at, reported_at: null } : null,
  })

  it('puts open resorts first, then sorts A–Z', () => {
    const sorted = sortResorts([
      resort('Moonstone', 'closed'),
      resort('Snow Valley', 'open'),
      resort('Blue Mountain', null),
      resort('Horseshoe', 'open'),
      resort('Chicopee', 'unknown'),
    ], NOW) // a fixed "now", or the reports go stale as real time passes
    expect(sorted.map((r) => r.name)).toEqual([
      'Horseshoe',
      'Snow Valley',
      'Blue Mountain',
      'Chicopee',
      'Moonstone',
    ])
  })

  it('does not put an out-of-date "open" report first', () => {
    const sorted = sortResorts(
      [resort('Horseshoe', 'open', '2026-12-20T12:00:00Z'), resort('Blue Mountain', null)],
      NOW,
    )
    expect(sorted.map((r) => r.name)).toEqual(['Blue Mountain', 'Horseshoe'])
  })

  it('sorts by distance within open and not-open groups when distances are known', () => {
    const distances = {
      'far-open': { minutes: 140, km: 171 },
      'near-open': { minutes: 50, km: 64 },
      'near-closed': { minutes: 40, km: 50 },
      'no-route': { minutes: null, km: null },
    }
    const sorted = sortResorts(
      [
        resort('far-open', 'open'),
        resort('no-route', null),
        resort('near-closed', 'closed'),
        resort('near-open', 'open'),
        resort('unlisted', null), // no entry at all: sorts with the unknowns, A–Z
      ],
      NOW,
      distances,
    )
    expect(sorted.map((r) => r.name)).toEqual([
      'near-open',
      'far-open',
      'near-closed',
      'no-route',
      'unlisted',
    ])
  })

  it('does not change the original array', () => {
    const list = [resort('B', null), resort('A', null)]
    sortResorts(list)
    expect(list[0].name).toBe('B')
  })
})

describe('heldStatusOf', () => {
  const fresh = { latest_report: { status: 'open', scraped_at: '2026-12-26T12:40:00Z', reported_at: null } }

  it('sends people to the resort for a hill snowbelt doesn’t read', () => {
    expect(heldStatusOf({ latest_report: null }, true, NOW)).toBe('held')
  })

  it('is the usual status for other hills', () => {
    expect(heldStatusOf(fresh, false, NOW)).toBe('open')
    expect(heldStatusOf({ latest_report: null }, false, NOW)).toBe('none')
  })
})

describe('forecastAgeText', () => {
  it('speaks up only once the forecast is over 12 hours old', () => {
    expect(forecastAgeText('2026-12-26T03:40:00Z', NOW)).toBeNull()
    expect(forecastAgeText('2026-12-26T03:39:00Z', NOW)).toBe('This forecast is from Dec 25, 10:39 pm, 12 h ago.')
    expect(forecastAgeText(null, NOW)).toBeNull()
  })
})

describe('statusOf', () => {
  const withReport = (scraped_at) => ({
    latest_report: { status: 'open', scraped_at, reported_at: null },
  })

  it('is "none" when there is no report', () => {
    expect(statusOf({ latest_report: null }, NOW)).toBe('none')
    expect(statusOf(withReport('2026-12-26T12:40:00Z'), NOW)).toBe('open')
  })

  it('is "stale" instead of the old status once the report is out of date', () => {
    expect(statusOf(withReport('2026-12-20T12:00:00Z'), NOW)).toBe('stale')
  })
})

describe('snowIntensity', () => {
  it('maps snowfall per hour to three levels', () => {
    expect(snowIntensity(null)).toBe(null)
    expect(snowIntensity(0)).toBe(null)
    expect(snowIntensity(0.1)).toBe('light')
    expect(snowIntensity(0.5)).toBe('moderate')
    expect(snowIntensity(2)).toBe('heavy')
  })
})

describe('number formatting', () => {
  it('keeps missing values as null, never 0', () => {
    expect(formatCm(null)).toBe(null)
    expect(formatCount(null, 20)).toBe(null)
  })

  it('formats temperatures with a real minus sign and no "-0"', () => {
    expect(formatTemp(-2.6)).toBe('−3°C')
    expect(formatTemp(-0.4)).toBe('0°C')
    expect(formatTemp(4.5)).toBe('5°C')
    expect(formatTemp(null)).toBe(null)
  })

  it('rounds centimetres sensibly', () => {
    expect(formatCm(0)).toBe('0 cm')
    expect(formatCm(0.35)).toBe('0.4 cm')
    expect(formatCm(12.6)).toBe('13 cm')
    expect(formatCount(14, 20)).toBe('14 of 20')
  })
})

describe('dailySummaries', () => {
  const hour = (iso, temp, snow, wind) => ({
    valid_at: iso,
    temperature_c: temp,
    precipitation_mm: null,
    snowfall_cm: snow,
    wind_kmh: wind,
  })

  it('groups hours by Toronto day, not UTC day', () => {
    const forecast = [
      hour('2026-12-26T20:00:00Z', -2, 0.5, 10), // 3 pm Dec 26
      hour('2026-12-27T03:00:00Z', -6, 1.0, 25), // 10 pm Dec 26 (UTC says Dec 27)
      hour('2026-12-27T15:00:00Z', -4, 2.0, 15), // 10 am Dec 27
      hour('2026-12-28T15:00:00Z', 1, null, null), // Dec 28
      hour('2026-12-29T15:00:00Z', 0, 0, 5), // Dec 29, past the 3-day cut
    ]
    const days = dailySummaries(forecast, NOW)

    expect(days).toHaveLength(3)
    expect(days[0]).toEqual({
      date: '2026-12-26',
      label: 'Rest of today',
      snowfall_cm: 1.5,
      high_c: -2,
      low_c: -6,
      peak_wind_kmh: 25,
    })
    expect(days[1].label).toBe('Tomorrow')
    expect(days[1].snowfall_cm).toBe(2)
    expect(days[2].label).toBe('Monday')
    expect(days[2].snowfall_cm).toBe(null) // all missing stays missing
    expect(days[2].peak_wind_kmh).toBe(null)
  })

  it('labels tomorrow by calendar date on the night before DST starts', () => {
    // 11:30 pm Mar 13, 2027 in Toronto (EST). Adding 24 h lands on Mar 15 at 00:30 EDT,
    // which used to mislabel Mar 15 as "Tomorrow" and Mar 14 as "Sunday".
    const now = new Date('2027-03-14T04:30:00Z')
    const forecast = [
      hour('2027-03-14T04:30:00Z', -3, 0, 10), // 11:30 pm Mar 13
      hour('2027-03-14T16:00:00Z', 2, 0, 10), // noon Mar 14 (EDT)
      hour('2027-03-15T16:00:00Z', 4, 0, 10), // noon Mar 15
    ]
    expect(dailySummaries(forecast, now).map((d) => d.label)).toEqual([
      'Rest of today',
      'Tomorrow',
      'Monday',
    ])
  })

  it('returns nothing for an empty forecast', () => {
    expect(dailySummaries([], NOW)).toEqual([])
  })
})

describe('openCountText', () => {
  const fresh = '2026-12-26T12:40:00Z'
  const old = '2026-12-24T12:40:00Z' // over 36 h before NOW: out of date, not open
  const resort = (status, scraped_at = fresh) => ({
    latest_report: status ? { status, scraped_at, reported_at: null } : null,
  })

  it('counts the hills reported open', () => {
    expect(openCountText([resort('open'), resort('open'), resort('closed'), resort(null)], NOW)).toBe('2 hills reported open')
  })

  it("doesn't count an out-of-date open report", () => {
    expect(openCountText([resort('open', old), resort('open')], NOW)).toBe('1 hill reported open')
  })

  it('tells "none open" apart from "nothing current to go on"', () => {
    expect(openCountText([resort('closed'), resort(null)], NOW)).toBe('No hills reported open')
    expect(openCountText([resort('open', old), resort(null)], NOW)).toBe('No current reports')
  })
})

describe('forecastDays', () => {
  const hour = (iso, snow) => ({ valid_at: iso, temperature_c: -3, precipitation_mm: null, snowfall_cm: snow, wind_kmh: 10 })
  const forecast = [
    hour('2026-12-26T20:00:00Z', 0.5), // 3 pm Dec 26
    hour('2026-12-27T03:00:00Z', 1.0), // 10 pm Dec 26
    hour('2026-12-27T15:00:00Z', 2.0), // 10 am Dec 27
  ]

  it('keeps each day’s hours, grouped by Toronto day', () => {
    const days = forecastDays(forecast, NOW)
    expect(days.map((d) => d.hours.length)).toEqual([2, 1])
    expect(days[0].hours[1].valid_at).toBe('2026-12-27T03:00:00Z')
  })

  it('gives the midnight hour to the day that just ended: its snow fell before midnight', () => {
    const days = forecastDays([...forecast, hour('2026-12-28T05:00:00Z', 4), hour('2026-12-28T06:00:00Z', 1)], NOW)
    expect(days.map((d) => [d.label, d.snowfall_cm])).toEqual([['Rest of today', 1.5], ['Tomorrow', 6], ['Monday', 1]])
  })

  it('matches dailySummaries apart from the hours', () => {
    const withoutHours = forecastDays(forecast, NOW).map(({ hours: _hours, ...d }) => d)
    expect(withoutHours).toEqual(dailySummaries(forecast, NOW))
  })
})

describe('formatHour', () => {
  it('shows the Toronto hour', () => {
    expect(formatHour('2026-12-27T15:00:00Z')).toBe('10 am')
    expect(formatHour('2026-12-27T17:00:00Z')).toBe('12 pm')
  })
})
