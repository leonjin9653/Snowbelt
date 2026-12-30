import { describe, expect, it } from 'vitest'
import { factsFor, RESORT_FACTS } from '../data/resortFacts.js'
import { nearestHills } from './nearby.js'

describe('nearestHills', () => {
  it('gives the 3 closest other hills, nearest first', () => {
    const near = nearestHills(factsFor('dagmar'), RESORT_FACTS)
    expect(near).toHaveLength(3)
    expect(near[0].slug).toBe('lakeridge') // about 2 km away
    expect(near[0].km).toBeLessThan(3)
    expect(near.map((h) => h.km)).toEqual([...near.map((h) => h.km)].sort((a, b) => a - b))
  })

  it('never lists the hill itself', () => {
    for (const facts of RESORT_FACTS) {
      expect(nearestHills(facts, RESORT_FACTS).map((h) => h.slug)).not.toContain(facts.slug)
    }
  })

  it('marks the hills on hold, whose numbers the page leaves out', () => {
    const near = nearestHills(factsFor('moonstone'), RESORT_FACTS)
    expect(near.find((h) => h.slug === 'horseshoe').held).toBe(true)
    expect(near.find((h) => h.slug === 'snow-valley').held).toBe(false)
  })

  it('groups the Barrie hills together', () => {
    const near = nearestHills(factsFor('horseshoe'), RESORT_FACTS).map((h) => h.slug)
    expect(near.slice(0, 2).sort()).toEqual(['moonstone', 'snow-valley'])
  })
})
