import { describe, expect, it } from 'vitest'
import { isNight, sunTimes } from './daylight.js'

const minutesApart = (a, b) => Math.abs(a - new Date(b)) / 60000

describe('sunTimes', () => {
  // Published Toronto times
  it.each([
    ['2026-12-27T17:00:00Z', '2026-12-27T07:50:00-05:00', '2026-12-27T16:47:00-05:00'],
    ['2027-06-21T17:00:00Z', '2027-06-21T05:36:00-04:00', '2027-06-21T21:03:00-04:00'],
  ])('is within 3 minutes on %s', (day, rise, set) => {
    const { sunrise, sunset } = sunTimes(new Date(day))
    expect(minutesApart(sunrise, rise)).toBeLessThan(3)
    expect(minutesApart(sunset, set)).toBeLessThan(3)
  })
})

describe('isNight', () => {
  it.each([
    ['2026-12-27T07:30:00-05:00', true],
    ['2026-12-27T12:00:00-05:00', false],
    ['2026-12-27T17:00:00-05:00', true],
    ['2026-12-27T23:59:00-05:00', true],
    ['2026-12-28T00:01:00-05:00', true],
  ])('%s is %s', (time, night) => {
    expect(isNight(new Date(time))).toBe(night)
  })
})
