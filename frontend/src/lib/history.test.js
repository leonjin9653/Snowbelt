import { describe, expect, it } from 'vitest'
import {
  describeDay,
  hasEnoughHistory,
  lineParts,
  niceMax,
  openBase,
  openDayRecord,
  seasonDays,
  sinceYesterday,
  surfaceGuess,
} from './history.js'

const NOW = new Date('2026-12-29T18:00:00Z') // 1 pm in Toronto
const day = (date, status = 'open', more = {}) => ({
  date, status, base_depth_cm: 25, runs_open: 21, runs_total: 37, lifts_open: 8, lifts_total: 12, snowfall_cm: 0, partial: false, ...more,
})
const week = ['22', '23', '24', '25', '26', '27', '28', '29'].map((d, i) => day(`2026-12-${d}`, i < 3 ? 'closed' : 'open'))

describe('openDayRecord', () => {
  it('counts open days among reported days', () => {
    expect(openDayRecord(week)).toBe('Reported open on 5 of 8 days since Dec 22.')
  })
  it('says when some days have no report, and never calls them closed', () => {
    const gap = week.map((d, i) => (i === 4 ? { ...d, status: null } : d))
    expect(openDayRecord(gap)).toBe('Reported open on 4 of 7 days with a clear report since Dec 22.')
  })
  it('leaves out days whose status was unclear', () => {
    const unclear = week.map((d, i) => (i === 4 ? { ...d, status: 'unknown' } : d))
    expect(openDayRecord(unclear)).toBe('Reported open on 4 of 7 days with a clear report since Dec 22.')
    expect(hasEnoughHistory(unclear.slice(1))).toBe(false)
  })
  it('has wording for a hill that hasn’t opened, and none without reports', () => {
    expect(openDayRecord(week.slice(0, 3))).toBe('Not reported open on any of 3 days since Dec 22.')
    expect(openDayRecord([day('2026-12-29', null)])).toBeNull()
  })
  it('needs a week of reports before the section shows', () => {
    expect(hasEnoughHistory(week)).toBe(true)
    expect(hasEnoughHistory(week.slice(2))).toBe(false)
    expect(hasEnoughHistory(week.map((d) => ({ ...d, status: null })))).toBe(false)
  })
})

describe('sinceYesterday', () => {
  // The report on the page, read at noon unless `more` says otherwise
  const report = (status, more = {}) => ({ ...day('2026-12-29', status, more), scraped_at: '2026-12-29T17:00:00Z', reported_at: null, ...more })
  const compare = (yesterday, today, now = NOW) =>
    sinceYesterday([day('2026-12-28', ...yesterday), day('2026-12-29', 'closed')], report(...today), now)

  it('lists what changed', () => {
    expect(compare(['open'], ['open', { runs_open: 22, lifts_open: 6, base_depth_cm: 30 }])).toBe(
      'Since yesterday: 1 more run open, 2 fewer lifts open, base up 5 cm.',
    )
  })
  it('says when nothing did', () => {
    expect(compare(['open'], ['open'])).toBe('Same runs, lifts and base as yesterday.')
  })
  it('leads with opening', () => {
    expect(compare(['closed'], ['open'])).toBe('Open today, after being closed yesterday.')
  })
  it('says nothing unless today’s report says open', () => {
    expect(compare(['open'], ['closed'])).toBeNull()
    expect(compare(['open'], ['unknown'])).toBeNull()
  })
  it('waits until 10 am, when the numbers are today’s', () => {
    expect(compare(['open'], ['open', { runs_open: 0, scraped_at: '2026-12-29T14:59:00Z' }])).toBeNull()
    expect(compare(['open'], ['open', { scraped_at: '2026-12-29T15:00:00Z' }])).toBe('Same runs, lifts and base as yesterday.')
  })
  it('says nothing when the resort dated its report before today', () => {
    expect(compare(['open'], ['open', { reported_at: '2026-12-28T05:00:00Z' }])).toBeNull()
    expect(compare(['open'], ['open', { reported_at: '2026-12-29T05:00:00Z' }])).not.toBeNull()
  })
  it('says nothing when closed both days, unclear, or without a report from each day', () => {
    expect(compare(['closed'], ['closed'])).toBeNull()
    expect(compare(['unknown'], ['open'])).toBeNull()
    expect(sinceYesterday([day('2026-12-28')], null, NOW)).toBeNull()
    expect(compare(['open'], ['open'], new Date('2026-12-30T18:00:00Z'))).toBeNull()
    expect(sinceYesterday([day('2026-12-27'), day('2026-12-29')], report('open'), NOW)).toBeNull()
    expect(sinceYesterday([], report('open'), NOW)).toBeNull()
  })
  it('doesn’t invent a change from a missing number', () => {
    expect(compare(['open', { base_depth_cm: null }], ['open'])).toBe('Same runs, lifts and base as yesterday.')
  })
})

describe('surfaceGuess', () => {
  // 48 hours ending at NOW; `at(hoursAgo)` returns that hour's weather
  const hours = (at) =>
    Array.from({ length: 48 }, (_, i) => {
      const ago = 47 - i
      return { valid_at: new Date(NOW - ago * 3600e3).toISOString(), temperature_c: -5, precipitation_mm: 0, snowfall_cm: 0, ...at(ago) }
    })

  it('soft while it’s thawing', () => {
    expect(surfaceGuess(hours((ago) => (ago < 3 ? { temperature_c: 3 } : {})), NOW)).toEqual({
      label: 'Soft or wet snow',
      reason: 'It’s 3°C at the hill.',
    })
  })
  it('firm after a thaw and a freeze, with when it ended', () => {
    expect(surfaceGuess(hours((ago) => (ago >= 20 && ago < 26 ? { temperature_c: 2 } : {})), NOW)).toEqual({
      label: 'Firm, maybe icy',
      reason: 'It was above freezing until 5 pm on Dec 28, and it’s −5°C now.',
    })
  })
  it('counts only the snow that fell after the thaw', () => {
    const thenSnow = (cm) => (ago) => (ago >= 30 ? { temperature_c: 2, snowfall_cm: 1 } : ago < 6 ? { snowfall_cm: cm } : {})
    expect(surfaceGuess(hours(thenSnow(1)), NOW).label).toBe('New snow on a firm base')
    expect(surfaceGuess(hours(thenSnow(0.3)), NOW).label).toBe('Firm, with a little new snow')
    expect(surfaceGuess(hours(thenSnow(0)), NOW).label).toBe('Firm, maybe icy')
  })
  it('mentions rain', () => {
    const rain = hours((ago) => (ago >= 20 && ago < 26 ? { temperature_c: 4, precipitation_mm: 1 } : {}))
    expect(surfaceGuess(rain, NOW).reason).toBe('It rained, then froze after 5 pm on Dec 28, and it’s −5°C now.')
  })
  it('counts rain below zero: freezing rain is the iciest', () => {
    const icy = hours((ago) => (ago >= 5 && ago < 15 ? { temperature_c: -1, precipitation_mm: 1.5 } : {}))
    expect(surfaceGuess(icy, NOW)).toEqual({
      label: 'Firm, maybe icy',
      reason: 'Freezing rain fell until 8 am today, and it’s −5°C now.',
    })
  })
  it('counts rain just above zero, and never says it froze when it didn’t', () => {
    const drizzle = hours((ago) => (ago < 10 ? { temperature_c: 0.8, precipitation_mm: 0.5 } : {}))
    expect(surfaceGuess(drizzle, NOW)).toEqual({ label: 'Soft or wet snow', reason: 'It’s around freezing, after rain.' })
    const cooling = hours((ago) => (ago < 5 ? { temperature_c: 0.7 } : ago < 12 ? { temperature_c: 4 } : {}))
    expect(surfaceGuess(cooling, NOW)).toEqual({ label: 'Soft or wet snow', reason: 'It’s around freezing, after a thaw.' })
  })
  it('stays firm when it froze and is now back near zero', () => {
    const back = hours((ago) => (ago >= 30 ? { temperature_c: 3 } : ago < 2 ? { temperature_c: 0.2 } : {}))
    expect(surfaceGuess(back, NOW).label).toBe('Firm, maybe icy')
  })
  it('doesn’t call an hour with no snowfall reading rain', () => {
    const noReading = hours((ago) => (ago < 10 ? { precipitation_mm: 1, snowfall_cm: null } : {}))
    expect(surfaceGuess(noReading, NOW).label).toBe('Packed snow')
  })
  it('only says "no thaw" when it never went above zero', () => {
    expect(surfaceGuess(hours(() => ({})), NOW).reason).toBe('Little new snow and no thaw in the last 48 hours.')
    expect(surfaceGuess(hours(() => ({ temperature_c: 0.8 })), NOW).reason).toBe(
      'Little new snow and little or no thaw in the last 48 hours.',
    )
  })
  it('fresh or packed when it stayed cold', () => {
    expect(surfaceGuess(hours(() => ({ snowfall_cm: 0.2 })), NOW).label).toBe('Fresh, soft snow')
    expect(surfaceGuess(hours(() => ({})), NOW).label).toBe('Packed snow')
  })
  it('ignores a brief touch of zero', () => {
    expect(surfaceGuess(hours((ago) => (ago === 10 ? { temperature_c: 1 } : ago === 11 ? { temperature_c: 0.4 } : {})), NOW).label).toBe('Packed snow')
  })
  it('says nothing on thin or old weather', () => {
    expect(surfaceGuess(hours(() => ({})).slice(20), NOW)).toBeNull()
    expect(surfaceGuess(hours(() => ({})), new Date(NOW.getTime() + 5 * 3600e3))).toBeNull()
    expect(surfaceGuess(undefined, NOW)).toBeNull()
  })
})

describe('the season chart’s shape', () => {
  it('starts at the first report and keeps missing days as gaps', () => {
    const days = seasonDays([day('2026-12-30', null), day('2026-12-31'), day('2027-01-02')])
    expect(days.map((d) => [d.date, d.status])).toEqual([['2026-12-31', 'open'], ['2027-01-01', null], ['2027-01-02', 'open']])
  })
  it('uses the base on open days only', () => {
    expect(openBase(day('2026-12-29'))).toBe(25)
    expect(openBase(day('2026-12-29', 'closed'))).toBeNull()
  })
  it('breaks the line at missing days', () => {
    expect(lineParts([null, 30, 25, null, 20])).toEqual([[[1, 30], [2, 25]], [[4, 20]]])
  })
  it('picks a round top at or above the biggest value', () => {
    expect([niceMax([30, null], 20), niceMax([], 20), niceMax([101], 20), niceMax([7.5], 4)]).toEqual([30, 20, 120, 8])
  })
  it('describes a day in words', () => {
    expect(describeDay(day('2026-12-27'))).toBe('Dec 27: open, 21 runs and 8 lifts, 25 cm base, no snowfall')
    expect(describeDay(day('2026-12-24', 'closed', { snowfall_cm: 3.2, partial: true }))).toBe(
      'Dec 24: closed, 3.2 cm of snowfall in the hours we have',
    )
    expect(describeDay({ date: '2026-12-24', status: null, snowfall_cm: null })).toBe('Dec 24: no report')
  })
})
