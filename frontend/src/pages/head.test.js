import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { factsFor, RESORT_FACTS } from '../data/resortFacts.js'
import { headTags, indexMeta, NOT_FOUND_META, resortMeta, sitemap } from './head.js'

const checked = (slug) => ({ ...factsFor(slug), checkedOn: '2027-01-02' })

describe('a resort page’s head', () => {
  it('is kept out of search results until its facts are checked', () => {
    const { checkedOn: _checkedOn, ...unchecked } = factsFor('moonstone')
    expect(headTags(resortMeta(unchecked))).toContain('noindex')
    expect(headTags(resortMeta(checked('moonstone')))).not.toContain('noindex')
  })

  it('gives every page its own title, description and canonical address', () => {
    const metas = [indexMeta(RESORT_FACTS), ...RESORT_FACTS.map(resortMeta)]
    for (const key of ['title', 'description', 'path']) {
      expect(new Set(metas.map((m) => m[key])).size).toBe(metas.length)
    }
    const head = headTags(resortMeta(factsFor('moonstone')))
    expect(head).toContain('<link rel="canonical" href="https://snowbeltski.com/resorts/moonstone" />')
    expect(head).toContain('property="og:url" content="https://snowbeltski.com/resorts/moonstone"')
  })

  it('promises a snow report only for the hills snowbelt scrapes', () => {
    const source = readFileSync(new URL('../../../backend/collectors/run_scrape.py', import.meta.url), 'utf8')
    const scraped = source.match(/^ADAPTERS\s*=\s*\[([^\]]*)\]/m)[1].match(/\w+/g).map((n) => n.replaceAll('_', '-'))
    expect(scraped.length).toBeGreaterThan(5)
    for (const facts of RESORT_FACTS) {
      const promised = resortMeta(facts).description.includes('what\'s open')
      expect([facts.slug, promised]).toEqual([facts.slug, scraped.includes(facts.slug)])
    }
  })

  it('has breadcrumbs that parse and end at the page itself', () => {
    const head = headTags(resortMeta(factsFor('sir-sams')))
    const data = JSON.parse(head.match(/ld\+json">(.*)<\/script>/)[1])
    expect(data['@type']).toBe('BreadcrumbList')
    expect(data.itemListElement.map((s) => s.name)).toEqual(['Home', 'Resorts', "Sir Sam's Ski & Ride"])
    expect(data.itemListElement[2].item).toBe('https://snowbeltski.com/resorts/sir-sams')
    expect(head).toContain('Sir Sam\'s Ski &amp; Ride')
  })

  it('has no canonical address on the not-found page', () => {
    const head = headTags(NOT_FOUND_META)
    expect(head).toContain('noindex')
    expect(head).not.toContain('canonical')
  })
})

describe('sitemap', () => {
  const paths = (facts) => [...sitemap(facts).matchAll(/<loc>https:\/\/snowbeltski\.com(.*?)<\/loc>/g)].map((m) => m[1])

  it('lists only the map and the privacy page until a hill is checked', () => {
    expect(paths([{ ...factsFor('moonstone'), checkedOn: undefined }])).toEqual(['/', '/privacy'])
  })

  it('adds the checked pages, and the list that links them', () => {
    const facts = [checked('moonstone'), { ...factsFor('boler'), checkedOn: undefined }]
    expect(paths(facts)).toEqual(['/', '/resorts', '/resorts/moonstone', '/privacy'])
  })
})
