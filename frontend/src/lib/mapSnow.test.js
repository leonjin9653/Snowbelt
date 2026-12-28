import { describe, expect, it } from 'vitest'
import { mapSnow, snowingNow } from './mapSnow.js'

const now = new Date('2026-12-28T20:00:00Z')
const resort = (hourCm, dayCm, validAt = '2026-12-28T19:00:00Z') => ({
  weather: { snowfall_cm: hourCm, valid_at: validAt },
  snowfall_24h_cm: dayCm,
})

it.each([
  ['nothing selected', null, 'light'],
  ['no snow now or in 24 h', resort(0, 0), 'light'],
  ['24 h not reported', resort(0, null), 'light'],
  ['no weather at all', { weather: null, snowfall_24h_cm: null }, 'light'],
  ['snowing lightly now', resort(0.3, 0.3), 'moderate'],
  ['stopped, but snowed in the past 24 h', resort(0, 4), 'moderate'],
  ['snowing hard now', resort(1.6, 2), 'heavy'],
  ['10 cm or more in 24 h', resort(0, 10), 'heavy'],
  ['old weather does not count as snowing now', resort(1.6, 0, '2026-12-28T10:00:00Z'), 'light'],
])('%s', (_, selected, expected) => {
  expect(mapSnow(selected, now)).toBe(expected)
})

describe('snowingNow', () => {
  const now = new Date('2026-12-28T15:30:00Z')
  const at = (iso, cm) => ({ valid_at: iso, snowfall_cm: cm })
  it('lists only resorts with snow in a recent hour', () => {
    const resorts = [
      { slug: 'a', weather: at('2026-12-28T15:00:00Z', 1) },
      { slug: 'b', weather: at('2026-12-28T15:00:00Z', 0) },
      { slug: 'c', weather: at('2026-12-27T09:00:00Z', 3) }, // old reading
      { slug: 'd', weather: null },
    ]
    expect(snowingNow(resorts, now).map((s) => [s.resort.slug, s.intensity])).toEqual([['a', 'moderate']])
  })
})
