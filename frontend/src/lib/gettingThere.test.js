import { describe, expect, it } from 'vitest'
import cityDriveTimes from '../data/cityDriveTimes.json'
import { RESORT_FACTS } from '../data/resortFacts.js'
import { cityTrips, directionsUrl } from './gettingThere.js'

const city = (name, minutes, km = 10.4) => ({ name, resorts: { hill: { minutes, km } } })

describe('cityTrips', () => {
  it('lists the nearest city first, rounded to 5 minutes and whole km', () => {
    expect(cityTrips('hill', [city('Far', 94, 143.7), city('Near', 26)])).toEqual([
      { name: 'Near', minutes: 25, km: 10 },
      { name: 'Far', minutes: 95, km: 144 },
    ])
  })

  it('leaves out cities over 2.5 h away or with no route', () => {
    const cities = [city('Edge', 150), city('Too far', 151), city('No road', null, null)]
    expect(cityTrips('hill', cities).map((c) => c.name)).toEqual(['Edge'])
  })

  it('never says 0 minutes', () => {
    expect(cityTrips('hill', [city('Here', 1)])[0].minutes).toBe(5)
  })
})

describe('the saved drive times', () => {
  it('cover every hill from every city, with at least one city in range', () => {
    expect(cityDriveTimes.cities).toHaveLength(7)
    for (const { slug } of RESORT_FACTS) {
      for (const { resorts } of cityDriveTimes.cities) expect(resorts[slug]?.minutes).toBeGreaterThan(0)
      expect(cityTrips(slug).length).toBeGreaterThan(0)
    }
  })
})

describe('directionsUrl', () => {
  it('names the hill and its town, with no starting point', () => {
    const url = new URL(directionsUrl({ name: 'Chicopee', area: 'Kitchener' }))
    expect(url.searchParams.get('destination')).toBe('Chicopee ski hill, Kitchener, Ontario')
    expect(url.searchParams.has('origin')).toBe(false)
  })
})
