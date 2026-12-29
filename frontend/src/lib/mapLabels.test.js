import { describe, expect, it } from 'vitest'
import { boxFor, estimateSignWidth, HIDDEN, overlaps, placeLabels } from './mapLabels.js'

describe('estimateSignWidth', () => {
  // Real widths measured in the browser (Jost 600, 15px, 12px padding each side)
  it.each([
    ['Brimacombe', 108.8],
    ['Chicopee', 88.5],
    ['Glen Eden', 95.6],
    ['Snow Valley', 105.6],
    ['Mount St. Louis Moonstone', 208.7],
    ["Sir Sam's Ski & Ride", 161.8],
  ])('is never narrower than %s really is', (name, measured) => {
    expect(estimateSignWidth(name)).toBeGreaterThanOrEqual(measured)
  })
})

describe('placeLabels', () => {
  it('puts a lone sign on the right', () => {
    expect(placeLabels([{ slug: 'a', x: 100, y: 100, width: 80 }])).toEqual({ a: 'right' })
  })

  it('moves the second of two near-identical points to another side', () => {
    // Like Dagmar and Lakeridge: 5 px apart at the starting zoom
    const sides = placeLabels([
      { slug: 'lakeridge', x: 500, y: 300, width: 90 },
      { slug: 'dagmar', x: 501, y: 305, width: 80 },
    ])
    expect(sides.lakeridge).toBe('right')
    expect(sides.dagmar).not.toBe('right')
  })

  it('keeps signs that are far apart on the right', () => {
    const sides = placeLabels([
      { slug: 'a', x: 100, y: 100, width: 80 },
      { slug: 'b', x: 100, y: 200, width: 80 },
    ])
    expect(sides).toEqual({ a: 'right', b: 'right' })
  })

  it('hides a label that has no free spot, unless it must show', () => {
    // Four dots in a tight square: the last labels have nowhere free to go
    const crowd = [0, 1, 2, 3, 4, 5].map((i) => ({
      slug: `r${i}`,
      x: 500 + (i % 3) * 6,
      y: 300 + Math.floor(i / 3) * 6,
      width: 120,
    }))
    const sides = placeLabels(crowd)
    expect(Object.values(sides)).toContain(HIDDEN)
    const forced = placeLabels([...crowd.slice(0, 5), { ...crowd[5], mustShow: true }])
    expect(forced.r5).not.toBe(HIDDEN)
  })

  it('places higher-priority labels first', () => {
    const sides = placeLabels([
      { slug: 'a', x: 500, y: 300, width: 90, priority: 3 },
      { slug: 'chosen', x: 501, y: 301, width: 90, priority: 0, mustShow: true },
    ])
    expect(sides.chosen).toBe('right')
    expect(sides.a).not.toBe('right')
  })

  it('shows both Dagmar and Lakeridge at the starting zoom, without overlap', () => {
    // Their real positions at zoom 7 (map.project), 2 km apart: under 3 px
    const items = [
      { slug: 'dagmar', x: 9187.9, y: 11913.8, width: estimateSignWidth('Dagmar Ski Resort') },
      { slug: 'lakeridge', x: 9187.8, y: 11911.3, width: estimateSignWidth('Ski Lakeridge') },
      { slug: 'brimacombe', x: 9231.7, y: 11912.0, width: estimateSignWidth('Brimacombe') },
    ]
    const sides = placeLabels(items)
    expect(sides.dagmar).not.toBe(HIDDEN)
    expect(sides.lakeridge).not.toBe(HIDDEN)
    expect(overlaps(boxFor(items[0], sides.dagmar), boxFor(items[1], sides.lakeridge), 0)).toBe(false)
  })

  it('never lets two shown labels overlap, however crowded', () => {
    let seed = 7
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    for (let round = 0; round < 50; round++) {
      const items = Array.from({ length: 14 }, (_, i) => ({
        slug: `r${i}`,
        x: random() * 600,
        y: random() * 400,
        width: 80 + random() * 120,
        priority: Math.floor(random() * 4),
      }))
      const sides = placeLabels(items)
      const boxes = items.filter((it) => sides[it.slug] !== HIDDEN).map((it) => boxFor(it, sides[it.slug]))
      for (let i = 0; i < boxes.length; i++)
        for (let j = i + 1; j < boxes.length; j++) expect(overlaps(boxes[i], boxes[j], 0)).toBe(false)
    }
  })

  it("does not cover another resort's dot", () => {
    // b's dot sits just right of a, so a's sign can't go right
    const sides = placeLabels([
      { slug: 'a', x: 100, y: 100, width: 80 },
      { slug: 'b', x: 140, y: 100, width: 80 },
    ])
    expect(sides.a).not.toBe('right')
  })
})

// ---------- Every real resort, every zoom (Dec 28 review) ----------

const REAL = [
  ['batawa', 'Batawa Ski Hill', 44.1655117, -77.5959706],
  ['blue-mountain', 'Blue Mountain Resort', 44.5025586, -80.3127754],
  ['boler', 'Boler Mountain', 42.9431484, -81.3400044],
  ['brimacombe', 'Brimacombe', 44.0245037, -78.5780446],
  ['chicopee', 'Chicopee', 43.4339204, -80.4201711],
  ['dagmar', 'Dagmar Ski Resort', 44.0102663, -79.0583747],
  ['glen-eden', 'Glen Eden', 43.5040492, -79.9442483],
  ['horseshoe', 'Horseshoe Resort', 44.5489673, -79.67367],
  ['moonstone', 'Mount St. Louis Moonstone', 44.6249198, -79.6725548],
  ['sir-sams', "Sir Sam's Ski & Ride", 45.1277187, -78.4847944],
  ['lakeridge', 'Ski Lakeridge', 44.029916, -79.0600163],
  ['snow-valley', 'Snow Valley', 44.4100736, -79.7915655],
]

// What Leaflet's map.project does (Web Mercator, 256 px tiles)
function project(lat, lng, zoom) {
  const size = 256 * 2 ** zoom
  const phi = (lat * Math.PI) / 180
  return {
    x: ((lng + 180) / 360) * size,
    y: ((1 - Math.log(Math.tan(phi) + 1 / Math.cos(phi)) / Math.PI) / 2) * size,
  }
}

function itemsAt(zoom, selected, origin) {
  const items = REAL.map(([slug, name, lat, lng], i) => ({
    slug,
    ...project(lat, lng, zoom),
    width: estimateSignWidth(name),
    priority: slug === selected ? 0 : i < 2 ? 2 : 3,
    mustShow: slug === selected,
  }))
  if (origin) {
    items.push({ slug: 'here', ...project(...origin, zoom), width: 143, priority: 1, mustShow: true, dot: false })
  }
  return items
}

const DOT = 7

describe('placeLabels with the real resorts', () => {
  const zooms = [6, 6.5, 7, 7.5, 8, 8.5, 9, 10, 11, 12, 13]
  const origins = [null, [43.47, -80.54], [44.01, -79.06]] // Waterloo; right on Dagmar

  it.each(zooms)('never overlaps two shown labels or covers a dot, at zoom %s', (zoom) => {
    for (const selected of [null, ...REAL.map((r) => r[0])]) {
      for (const origin of origins) {
        const items = itemsAt(zoom, selected, origin)
        const sides = placeLabels(items)
        const shown = items.filter((it) => sides[it.slug] !== HIDDEN)
        const boxes = shown.map((it) => ({ it, box: boxFor(it, sides[it.slug]) }))
        // The selected resort and "You're about here" always show
        if (selected) expect(sides[selected]).not.toBe(HIDDEN)
        if (origin) expect(sides.here).not.toBe(HIDDEN)
        for (let i = 0; i < boxes.length; i++) {
          for (let j = i + 1; j < boxes.length; j++) {
            // Two must-show labels may be forced together only if nothing else fits
            const forced = boxes[i].it.mustShow && boxes[j].it.mustShow
            if (!forced) expect(overlaps(boxes[i].box, boxes[j].box, 0)).toBe(false)
          }
        }
        for (const { it, box } of boxes) {
          if (it.mustShow) continue
          for (const other of items) {
            if (other === it || other.dot === false) continue
            const dot = { left: other.x - DOT, right: other.x + DOT, top: other.y - DOT, bottom: other.y + DOT }
            expect(overlaps(box, dot, 0)).toBe(false)
          }
        }
      }
    }
  })

  it('shows every label once zoomed in to 9', () => {
    const sides = placeLabels(itemsAt(9, null, null))
    expect(Object.values(sides)).not.toContain(HIDDEN)
  })

  it('gives the same answer every time for the same input', () => {
    const items = itemsAt(7, 'dagmar', [43.47, -80.54])
    expect(placeLabels(items)).toEqual(placeLabels(items))
  })

  it('copes with nothing to place, and with one label wider than the screen', () => {
    expect(placeLabels([])).toEqual({})
    expect(placeLabels([{ slug: 'a', x: 0, y: 0, width: 5000 }])).toEqual({ a: 'right' })
  })
})
