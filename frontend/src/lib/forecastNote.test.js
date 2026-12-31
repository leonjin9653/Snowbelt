import { describe, expect, it } from 'vitest'
import { forecastNote } from './forecastNote.js'

const NOW = new Date('2026-12-30T12:00:00Z')
const at = (hoursAhead, snowfall_cm) => ({
  valid_at: new Date(NOW.getTime() + hoursAhead * 3600_000).toISOString(),
  snowfall_cm,
})
// 72 hours of forecast from 7 am: `soon` cm over the first day, `later` over the 41 hours
// left of the 3 days shown
function forecast(soon, later) {
  return Array.from({ length: 72 }, (_, i) =>
    at(i + 1, i < 24 ? soon / 24 : later / 41),
  )
}

describe('forecastNote', () => {
  it('names snow coming soon, then quiet', () => {
    expect(forecastNote(forecast(8, 0), NOW)).toBe(
      'About 8 cm of snow expected in the next 24 hours, then little or none.',
    )
  })

  it('names snow soon and more later', () => {
    expect(forecastNote(forecast(5, 12), NOW)).toBe(
      'About 5 cm of snow expected in the next 24 hours, and about 12 cm more after that.',
    )
  })

  it('names snow arriving later', () => {
    expect(forecastNote(forecast(0.2, 6), NOW)).toBe(
      'Little or no snow expected in the next 24 hours, then about 6 cm.',
    )
  })

  it('says when little or no snow is expected', () => {
    expect(forecastNote(forecast(0, 0.4), NOW)).toBe('Little or no snow expected in the forecast.')
  })

  it('leaves out snow past the 3 days shown under it', () => {
    const hours = forecast(0, 0).map((h, i) => (i >= 66 ? { ...h, snowfall_cm: 2 } : h))
    expect(forecastNote(hours, NOW)).toBe('Little or no snow expected in the forecast.')
  })

  it('says nothing without a forecast or without any amounts', () => {
    expect(forecastNote([], NOW)).toBeNull()
    expect(forecastNote(null, NOW)).toBeNull()
    expect(forecastNote([at(1, null), at(30, null)], NOW)).toBeNull()
  })

  it('skips missing amounts instead of counting them as 0', () => {
    const hours = [at(1, 3), at(2, null), at(3, 2)]
    expect(forecastNote(hours, NOW)).toBe('About 5 cm of snow expected in the next 24 hours.')
  })

  it('never judges the snow', () => {
    for (const [soon, later] of [[0, 0], [8, 0], [5, 12], [0, 6], [30, 30]]) {
      expect(forecastNote(forecast(soon, later), NOW)).not.toMatch(
        /best|good|great|ideal|perfect|excellent|recommend|poor|bad/i,
      )
    }
  })
})
