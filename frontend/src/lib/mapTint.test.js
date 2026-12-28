import { describe, expect, it } from 'vitest'
import { hexToRgb, lightness, tableValues, tintStops } from './mapTint.js'

const DAY = { land: '#e3e7f8', water: '#a4b8ec', road: '#f7f6fd', text: '#525d88' }
const NIGHT = { land: '#27305c', water: '#141b40', road: '#3a4380', text: '#b5bbde' }

// The colour the filter gives a tile pixel of this lightness
function tinted(stops, at) {
  const samples = 1001
  const index = Math.round(at * (samples - 1))
  return [0, 1, 2].map((c) => Math.round(Number(tableValues(stops, c, samples).split(' ')[index]) * 255))
}

// Within 2 of 255 per channel: the filter samples the stops, so exact stops round a little
function expectColour(actual, hex) {
  hexToRgb(hex).forEach((v, i) => expect(Math.abs(actual[i] - v)).toBeLessThanOrEqual(2))
}

describe('tintStops', () => {
  it('turns day land and water into our land and water', () => {
    const stops = tintStops(DAY)
    expectColour(tinted(stops, lightness([250, 250, 248])), DAY.land)
    expectColour(tinted(stops, lightness([212, 218, 220])), DAY.water)
  })

  it('turns the same tiles into our night land and water', () => {
    const stops = tintStops(NIGHT)
    expectColour(tinted(stops, lightness([250, 250, 248])), NIGHT.land)
    expectColour(tinted(stops, lightness([212, 218, 220])), NIGHT.water)
  })

  it('gives place names the text colour, so they stay readable', () => {
    expect(tinted(tintStops(DAY), 0.3)).toEqual(hexToRgb(DAY.text))
    expect(tinted(tintStops(NIGHT), 0.3)).toEqual(hexToRgb(NIGHT.text))
  })
})

describe('tableValues', () => {
  it('has one value per sample, between 0 and 1', () => {
    const values = tableValues(tintStops(DAY), 0).split(' ').map(Number)
    expect(values).toHaveLength(33)
    expect(values.every((v) => v >= 0 && v <= 1)).toBe(true)
  })
})
