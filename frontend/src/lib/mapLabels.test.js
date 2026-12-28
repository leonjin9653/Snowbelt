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
