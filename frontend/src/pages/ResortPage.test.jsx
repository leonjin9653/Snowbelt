import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { pageData, renderIndex, renderResort } from './render.jsx'

// What a visitor without JavaScript (or a search engine) gets in the built page
const text = (html) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')

describe('a built resort page', () => {
  const html = renderResort('glen-eden')

  it('has the name as its only h1, with the area and description', () => {
    expect(html.match(/<h1/g)).toHaveLength(1)
    expect(text(html)).toContain('Glen Eden')
    expect(text(html)).toContain('Milton, in Kelso Conservation Area')
    expect(text(html)).toContain('Its slope report lists 17 runs and 6 lifts.')
  })

  it('lists the 3 nearest hills, linked to their pages', () => {
    const { nearby } = pageData('glen-eden')
    expect(nearby).toHaveLength(3)
    for (const hill of nearby) expect(html).toContain(`href="/resorts/${hill.slug}"`)
  })

  it('says where the nearby distances are measured from', () => {
    expect(text(html)).toContain('Straight-line distances from Glen Eden.')
  })

  it('has a usual week with where and when it was read', () => {
    const snowValley = renderResort('snow-valley')
    expect(text(snowValley)).toContain('9 am to 9 pm')
    expect(text(snowValley)).toContain('Jan 1, 2027')
    expect(snowValley).toContain('href="https://www.skisnowvalley.com/about/"')
  })

  it('sends people to the resort when there are no hours to give', () => {
    for (const slug of ['boler', 'blue-mountain', 'glen-eden', 'chicopee']) {
      expect(text(renderResort(slug))).toContain('Hours change through the season.')
    }
  })

  it('builds in no dated hours: only the browser knows today’s date', () => {
    for (const slug of ['lakeridge', 'sir-sams']) {
      const built = text(renderResort(slug))
      expect(built).toContain('Hours change through the season.')
      expect(built).not.toContain('Posted for')
    }
  })

  it('has drive times from the cities within 2.5 h, credited, with no map yet', () => {
    expect(text(html)).toMatch(/Mississauga\s+35 min\s+39 km/)
    expect(text(html)).toContain('openrouteservice')
    expect(html).toContain('href="https://creativecommons.org/licenses/by-sa/4.0/"')
    expect(html).not.toContain('there__map')
    // 3 h 27 min from Toronto: not a day trip
    expect(text(renderResort('sir-sams'))).not.toContain('Toronto')
  })

  it('puts the description under its own heading, not under Today', () => {
    expect(text(html)).toContain('About Glen Eden')
    expect(html.indexOf('page__description')).toBeGreaterThan(html.indexOf('nearby-title'))
  })

  it('has the resort’s links, the map link and the footer', () => {
    expect(text(html)).toContain('On Glen Eden’s site')
    expect(html).toContain('href="https://gleneden.on.ca/"')
    expect(html).toContain('href="https://gleneden.on.ca/at-glen-eden/slope-conditions/"')
    expect(html).toContain('href="https://gleneden.on.ca/plan-your-visit/"')
    expect(html).toContain('href="/?resort=glen-eden"')
    expect(text(html)).toContain('snowbelt isn’t affiliated with Glen Eden')
    expect(text(html)).toContain('Open-Meteo')
  })

  it('builds in no live conditions: they load in the browser', () => {
    expect(text(html)).not.toMatch(/Runs open|Base depth|Season so far|our guess|\bOpen\b(?!-Meteo)|\bClosed\b/)
    expect(html).toContain('page__pending')
  })

  it('shows the note, and no description, for the hills on hold', () => {
    const blue = renderResort('blue-mountain')
    expect(text(blue)).toContain('snowbelt doesn’t show Blue Mountain’s snow report.')
    expect(blue).toContain('href="https://www.bluemountain.ca/mountain/mountain-report"')
    expect(blue).not.toContain('page__description')

    const horseshoe = renderResort('horseshoe')
    expect(text(horseshoe)).toContain('snowbelt has paused Horseshoe’s snow report.')
    expect(horseshoe).not.toContain('page__description')
    expect(horseshoe).not.toContain('about-title')
  })

  it('says so for the hills snowbelt doesn’t collect, with a link', () => {
    const batawa = renderResort('batawa')
    expect(text(batawa)).toContain('snowbelt doesn’t collect Batawa’s snow report.')
    expect(batawa).toContain('href="https://www.batawaskihill.com/"')
    expect(text(renderResort('sir-sams'))).toContain('snowbelt doesn’t collect Sir Sam’s snow report.')
  })
})

describe('the list of all pages', () => {
  it('links every resort page', () => {
    const html = renderIndex()
    expect(html.match(/href="\/resorts\/[a-z-]+"/g)).toHaveLength(12)
  })
})

describe('server rendering', () => {
  it('needs no browser globals', () => {
    expect(typeof window).toBe('undefined')
    expect(() => renderToString(<div />)).not.toThrow()
  })
})
