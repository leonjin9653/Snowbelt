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
