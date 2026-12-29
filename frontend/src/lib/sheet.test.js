import { describe, expect, it } from 'vitest'
import { STOPS, clampTop, isTap, settleStop, stopTops, tapStop } from './sheet.js'

// An iPhone-sized screen: 844 px tall, 34 px home-bar safe area
const tops = stopTops(844, 34)

describe('stopTops', () => {
  it('puts full 64 px from the top, half at 48%, down showing 118 px plus the safe area', () => {
    expect(tops).toEqual({ full: 64, half: 405, down: 692 })
  })
})

describe('clampTop', () => {
  it('keeps a drag between full and down', () => {
    expect(clampTop(10, tops)).toBe(64)
    expect(clampTop(900, tops)).toBe(692)
    expect(clampTop(300, tops)).toBe(300)
  })
})

describe('settleStop', () => {
  it('settles a slow drag at the nearest height', () => {
    expect(settleStop(200, 0.1, tops, 'half')).toBe('full')
    expect(settleStop(380, -0.1, tops, 'full')).toBe('half')
    expect(settleStop(600, 0, tops, 'half')).toBe('down')
  })

  it('moves a quick flick one height in its direction', () => {
    expect(settleStop(390, -0.9, tops, 'half')).toBe('full')
    expect(settleStop(420, 0.9, tops, 'half')).toBe('down')
    expect(settleStop(80, 0.9, tops, 'full')).toBe('half')
  })

  it('stops a flick past the last height at that height', () => {
    expect(settleStop(64, -2, tops, 'full')).toBe('full')
    expect(settleStop(692, 2, tops, 'down')).toBe('down')
  })
})

describe('isTap', () => {
  it('counts under 6 px of movement as a tap', () => {
    expect(isTap(5.9)).toBe(true)
    expect(isTap(-5)).toBe(true)
    expect(isTap(6)).toBe(false)
  })
})

describe('tapStop', () => {
  it('goes from half to full, and from full or down to half', () => {
    expect(tapStop('half')).toBe('full')
    expect(tapStop('full')).toBe('half')
    expect(tapStop('down')).toBe('half')
  })

  it('keeps the heights in order on a very short screen', () => {
    for (const height of [120, 180, 240, 300, 500, 900]) {
      for (const safe of [0, 34]) {
        const tops = stopTops(height, safe)
        expect(tops.full).toBeLessThanOrEqual(tops.half)
        expect(tops.half).toBeLessThanOrEqual(tops.down)
      }
    }
  })

  it('settles a drag at exactly one height, wherever the finger lifts', () => {
    const tops = stopTops(844, 34)
    for (let top = -200; top < 1200; top += 37) {
      for (const velocity of [-3, -0.6, -0.2, 0, 0.2, 0.6, 3]) {
        for (const from of STOPS) expect(STOPS).toContain(settleStop(clampTop(top, tops), velocity, tops, from))
      }
    }
  })

  it('does not treat NaN speed (a zero-length sample) as a flick', () => {
    const tops = stopTops(844)
    expect(settleStop(tops.half + 5, Number.NaN, tops, 'half')).toBe('half')
  })
})
