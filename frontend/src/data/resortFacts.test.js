import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { factsFor, RESORT_FACTS } from './resortFacts.js'

// Each seed row: ('slug', 'name', lat, lng, 'website', 'report', adapter, 'pricing').
// A name can hold an escaped quote ('Sir Sam''s ...').
const SEED = readFileSync(new URL('../../../backend/db/seed.sql', import.meta.url), 'utf8')
const ROW =
  /\(\s*'([a-z-]+)',\s*'((?:[^']|'')*)',\s*(-?[\d.]+),\s*(-?[\d.]+),\s*'([^']*)',\s*'([^']*)',\s*(?:NULL|'[^']*'),\s*'([^']*)'\s*\)/g

const seedRows = [...SEED.matchAll(ROW)].map((m) => ({
  slug: m[1],
  name: m[2].replaceAll("''", "'"),
  latitude: Number(m[3]),
  longitude: Number(m[4]),
  websiteUrl: m[5],
  reportUrl: m[6],
  pricingUrl: m[7],
}))

describe('resort facts', () => {
  it('lists the same 12 hills as seed.sql', () => {
    expect(seedRows).toHaveLength(12)
    expect(RESORT_FACTS.map((f) => f.slug).sort()).toEqual(seedRows.map((r) => r.slug).sort())
  })

  it.each(seedRows)('matches the seed row for $slug', (row) => {
    const facts = factsFor(row.slug)
    expect({
      slug: facts.slug,
      name: facts.name,
      latitude: facts.latitude,
      longitude: facts.longitude,
      websiteUrl: facts.websiteUrl,
      reportUrl: facts.reportUrl,
      pricingUrl: facts.pricingUrl,
    }).toEqual(row)
  })

  it('has unique slugs and an area line for every hill', () => {
    expect(new Set(RESORT_FACTS.map((f) => f.slug)).size).toBe(RESORT_FACTS.length)
    for (const facts of RESORT_FACTS) expect(facts.area).toBeTruthy()
  })

  it('drafts nothing for the hills whose terms limit their site (D10, D27)', () => {
    for (const slug of ['blue-mountain', 'horseshoe']) {
      expect(factsFor(slug).description).toBeNull()
      expect(factsFor(slug).reportNote).toMatch(/See (it on )?their site/)
    }
  })

  it('takes no hours, offers or links from the held hills’ sites either', () => {
    for (const slug of ['blue-mountain', 'horseshoe']) {
      for (const key of ['visit', 'trailMapUrl', 'webcamsUrl']) expect(factsFor(slug)[key]).toBeUndefined()
    }
  })

  it('says when and where every other hill’s hours were read, on its own site', () => {
    const site = (url) => new URL(url).hostname.replace(/^www\./, '')
    const others = RESORT_FACTS.filter((f) => !['blue-mountain', 'horseshoe'].includes(f.slug))
    for (const facts of others) {
      expect(facts.visit.readOn).toMatch(/^20\d\d-\d\d-\d\d$/)
      expect(facts.visit.hours === null || facts.visit.hours.length > 0).toBe(true)
      for (const key of facts.visit.offers) {
        expect(['night', 'park', 'tubing', 'rentals', 'lessons']).toContain(key)
      }
      for (const url of [facts.visit.hoursUrl, facts.trailMapUrl, facts.webcamsUrl].filter(Boolean)) {
        expect(site(url)).toBe(site(facts.websiteUrl))
      }
    }
  })

  it('has an end date wherever the hours were posted for certain weeks', () => {
    for (const { visit } of RESORT_FACTS) {
      if (/^Posted for/.test(visit?.hoursNote)) expect(visit.hoursUntil).toMatch(/^20\d\d-\d\d-\d\d$/)
    }
  })

  it('returns null for an unknown slug', () => {
    expect(factsFor('nope')).toBeNull()
  })
})
