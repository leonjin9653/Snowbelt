import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { forgetPlace, savedPlace, savePlace, saveSnowmanAnswered, saveSnowmanShown, snowmanHasAsked } from './place.js'

function fakeStorage() {
  const items = new Map()
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, String(value)),
    removeItem: (key) => items.delete(key),
  }
}
// A new tab has its own sessionStorage but the same localStorage
const newTab = () => vi.stubGlobal('sessionStorage', fakeStorage())

beforeEach(() => {
  vi.stubGlobal('localStorage', fakeStorage())
  newTab()
})
afterEach(() => vi.unstubAllGlobals())

describe('the saved place', () => {
  it('lasts for the tab, and no longer', () => {
    savePlace({ lat: 43.47, lng: -80.54 })
    expect(savedPlace()).toEqual({ lat: 43.47, lng: -80.54 })
    newTab()
    expect(savedPlace()).toBeNull()
  })
  it('can be forgotten', () => {
    savePlace({ lat: 43.47, lng: -80.54 })
    forgetPlace()
    expect(savedPlace()).toBeNull()
  })
  it('ignores anything that isn’t a point', () => {
    for (const bad of ['', 'x', 'null', '{}', '{"lat":"43","lng":-80}', '{"lat":943,"lng":-80}', '{"lat":43}']) {
      sessionStorage.setItem('snowbelt-place', bad)
      expect(savedPlace()).toBeNull()
    }
  })
})

describe('the snowman', () => {
  it('asks on a first visit', () => expect(snowmanHasAsked()).toBe(false))
  it('never asks again after an answer, in any tab', () => {
    saveSnowmanAnswered()
    newTab()
    expect(snowmanHasAsked()).toBe(true)
  })
  it('without an answer, waits for a new tab', () => {
    saveSnowmanShown()
    expect(snowmanHasAsked()).toBe(true)
    newTab()
    expect(snowmanHasAsked()).toBe(false)
  })
  it('doesn’t ask while the tab has a place', () => {
    savePlace({ lat: 43.47, lng: -80.54 })
    expect(snowmanHasAsked()).toBe(true)
  })
})

it('breaks nothing when storage is blocked', () => {
  const blocked = { getItem: () => { throw new Error('blocked') }, setItem: () => { throw new Error('blocked') }, removeItem: () => { throw new Error('blocked') } }
  vi.stubGlobal('localStorage', blocked)
  vi.stubGlobal('sessionStorage', blocked)
  savePlace({ lat: 43.47, lng: -80.54 })
  forgetPlace()
  saveSnowmanShown()
  saveSnowmanAnswered()
  expect(savedPlace()).toBeNull()
  expect(snowmanHasAsked()).toBe(false)
})
