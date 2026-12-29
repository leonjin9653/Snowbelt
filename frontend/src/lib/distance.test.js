import { describe, expect, it } from 'vitest'
import {
  distanceRank,
  formatDistance,
  formatDrive,
  tripText,
  roundCoord,
  straightLineDistances,
  straightLineKm,
} from './distance.js'

describe('roundCoord', () => {
  it('keeps 2 decimals, about 1 km', () => {
    expect(roundCoord(43.65432)).toBe(43.65)
    expect(roundCoord(-79.38361)).toBe(-79.38)
  })
})

describe('straightLineKm', () => {
  it('matches known distances', () => {
    // Downtown Toronto to Horseshoe Resort: about 103 km in a straight line (133 km by road)
    expect(straightLineKm(43.65, -79.38, 44.55, -79.67)).toBeCloseTo(102.6, 0)
    expect(straightLineKm(44, -79, 44, -79)).toBe(0)
  })
})

describe('straightLineDistances', () => {
  it('gives every resort a straight-line distance marked as such', () => {
    const d = straightLineDistances([{ slug: 'a', latitude: 44, longitude: -79 }], 44, -79)
    expect(d).toEqual({ a: { km: 0, minutes: null, straight: true } })
  })
})

describe('formatDrive and formatDistance', () => {
  it('reads like a person would say it', () => {
    expect(formatDrive(50)).toBe('50 min drive')
    expect(formatDrive(85)).toBe('1 h 25 min drive')
    expect(formatDrive(120)).toBe('2 h drive')
    expect(formatDrive(null)).toBe(null)
  })

  it('prefers drive time, falls back to km, and says nothing when unknown', () => {
    expect(formatDistance({ minutes: 90, km: 133.3 })).toBe('1 h 30 min drive')
    expect(formatDistance({ minutes: null, km: 102.6, straight: true })).toBe('103 km away')
    expect(formatDistance({ minutes: null, km: null })).toBe(null)
    expect(formatDistance(undefined)).toBe(null)
  })
})

describe('distanceRank', () => {
  it('sorts known distances first and unknown ones last', () => {
    expect(distanceRank({ minutes: 50, km: 64 })).toBe(50)
    expect(distanceRank({ minutes: null, km: 80 })).toBe(80)
    expect(distanceRank({ minutes: null, km: null })).toBe(Infinity)
    expect(distanceRank(undefined)).toBe(Infinity)
  })
})

describe('tripText', () => {
  it('gives the drive time and road distance', () => {
    expect(tripText({ minutes: 94, km: 198.6 })).toBe('1 h 34 min drive, 199 km by road')
    expect(tripText({ minutes: 45, km: null })).toBe('45 min drive')
  })

  it('falls back to straight-line distance, and to nothing', () => {
    expect(tripText({ minutes: null, km: 95.4, straight: true })).toBe('About 95 km away in a straight line')
    expect(tripText(null)).toBe(null)
    expect(tripText({ minutes: null, km: null })).toBe(null)
  })
})

// ---------- Edge cases (Dec 28 review) ----------

describe('nearly there', () => {
  it('never says "0 min" or "0 km"', () => {
    expect(tripText({ minutes: 0, km: 0 })).toBe('Under 1 min drive, under 1 km by road')
    expect(tripText({ minutes: null, km: 0.2 })).toBe('Under 1 km away in a straight line')
    expect(formatDistance({ km: 0.3 })).toBe('under 1 km away')
    expect(formatDrive(0)).toBe('Under 1 min drive')
  })

  it('rounds odd minute values instead of printing decimals', () => {
    expect(formatDrive(59.6)).toBe('1 h drive')
    expect(formatDrive(61.2)).toBe('1 h 1 min drive')
  })

  it('says nothing for nonsense values', () => {
    expect(formatDrive(Number.NaN)).toBeNull()
    expect(formatDrive(Infinity)).toBeNull()
  })
})

describe('roundCoord in URLs', () => {
  // The API redirects any other spelling, so the URL must read exactly like Python's
  // f"{value:g}" of the same rounded number: no float noise, no trailing zeros
  it('always writes at most 2 decimals, with no float noise', () => {
    for (let i = 0; i < 5000; i++) {
      const value = 41.5 + Math.random() * 5.5
      const text = String(roundCoord(value))
      expect(text).toMatch(/^-?\d+(\.\d{1,2})?$/)
    }
    for (let i = 0; i < 5000; i++) {
      const text = String(roundCoord(-84 + Math.random() * 10))
      expect(text).toMatch(/^-\d+(\.\d{1,2})?$/)
    }
  })

  it('writes whole and one-decimal values the short way', () => {
    expect(String(roundCoord(43.0001))).toBe('43')
    expect(String(roundCoord(-80.4999))).toBe('-80.5')
  })
})
