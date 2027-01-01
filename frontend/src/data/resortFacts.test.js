import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { periodOn } from '../lib/visitHours.js'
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
      for (const { hours } of facts.visit.periods) expect(hours.length).toBeGreaterThan(0)
      for (const key of facts.visit.offers) {
        expect(['night', 'park', 'tubing', 'rentals', 'lessons']).toContain(key)
      }
      for (const url of [facts.visit.hoursUrl, facts.trailMapUrl, facts.webcamsUrl].filter(Boolean)) {
        expect(site(url)).toBe(site(facts.websiteUrl))
      }
    }
  })

  it('has both dates, in order, on every dated period, and every period can be reached', () => {
    for (const { visit } of RESORT_FACTS) {
      for (const period of visit?.periods ?? []) {
        if (!period.from && !period.until) continue
        expect(period.from).toMatch(/^20\d\d-\d\d-\d\d$/)
        expect(period.until).toMatch(/^20\d\d-\d\d-\d\d$/)
        expect(period.from <= period.until).toBe(true)
        expect(periodOn(visit.periods, period.from)).toBe(period)
      }
    }
  })

  const hoursOn = (slug, today) => periodOn(factsFor(slug).visit.periods, today)?.hours ?? null

  it.each([
    ['lakeridge', '2027-01-01', [['Today', '10 am to 9:30 pm']]],
    ['lakeridge', '2027-01-04', [['Today', 'Closed']]],
    ['lakeridge', '2027-01-05', [['Every day', '9 am to 9:30 pm']]],
    ['lakeridge', '2027-01-31', null],
    ['sir-sams', '2027-01-03', [['Every day', '9 am to 4:30 pm']]],
    ['sir-sams', '2027-01-05', [['Today', 'Closed']]],
    ['sir-sams', '2027-02-15', [['Today (Family Day)', '9 am to 4:30 pm']]],
    ['sir-sams', '2027-03-14', [['Every day', '9 am to 4:30 pm']]],
    ['sir-sams', '2027-03-22', null],
  ])('%s on %s', (slug, today, hours) => {
    expect(hoursOn(slug, today)).toEqual(hours)
  })

  it('has Sir Sam’s closed on Mondays from January 6', () => {
    expect(hoursOn('sir-sams', '2027-01-06')).toContainEqual(['Monday', 'Closed'])
  })

  it('returns null for an unknown slug', () => {
    expect(factsFor('nope')).toBeNull()
  })
})
