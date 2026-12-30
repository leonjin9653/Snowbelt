import { describe, expect, it } from 'vitest'
import { hexToRgb, tintPixels, tintStops, tintTable } from './mapTint.js'

const DAY = { land: '#e3e7f8', water: '#a4b8ec', road: '#f7f6fd', text: '#525d88' }
const NIGHT = { land: '#27305c', water: '#141b40', road: '#3a4380', text: '#b5bbde' }

// What one tile pixel becomes
function tinted(colors, rgb) {
  const data = new Uint8ClampedArray([...rgb, 255])
  tintPixels(data, tintTable(tintStops(colors)))
  expect(data[3]).toBe(255) // opacity is left alone
  return [...data.slice(0, 3)]
}

// Within 2 of 255 per channel: lightness is rounded to one of 256 steps
function expectColour(actual, hex) {
  hexToRgb(hex).forEach((v, i) => expect(Math.abs(actual[i] - v)).toBeLessThanOrEqual(2))
}

describe.each([
  ['day', DAY],
  ['night', NIGHT],
])('tiles by %s', (_, colors) => {
  it('turn land, water and roads into our colours', () => {
    expectColour(tinted(colors, [250, 250, 248]), colors.land)
    expectColour(tinted(colors, [212, 218, 220]), colors.water)
    expectColour(tinted(colors, [255, 255, 255]), colors.road)
  })

  it('give place names the text colour, so they stay readable', () => {
    expect(tinted(colors, [76, 76, 76])).toEqual(hexToRgb(colors.text))
    expect(tinted(colors, [0, 0, 0])).toEqual(hexToRgb(colors.text))
  })
})

it('recolours every pixel', () => {
  const data = new Uint8ClampedArray([0, 0, 0, 255, 250, 250, 248, 255])
  tintPixels(data, tintTable(tintStops(NIGHT)))
  expect([...data.slice(0, 3)]).not.toEqual([...data.slice(4, 7)])
})
