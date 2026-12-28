import { describe, expect, it } from 'vitest'
import { makeFlake, PATCH_SOLID, patchFade, patchFlake, randomFrom, stepFlake, windAt, wrapFlake } from './snowEngine.js'

describe('makeFlake', () => {
  it('makes near flakes bigger and faster than far ones', () => {
    const random = randomFrom(42)
    const flakes = Array.from({ length: 200 }, () => makeFlake(random, 400, 300))
    const near = flakes.filter((f) => f.depth > 0.7)
    const far = flakes.filter((f) => f.depth < 0.2)
    const avg = (list, key) => list.reduce((s, f) => s + f[key], 0) / list.length
    expect(avg(near, 'size')).toBeGreaterThan(avg(far, 'size'))
    expect(avg(near, 'fall')).toBeGreaterThan(avg(far, 'fall'))
    expect(near.every((f) => f.crystal)).toBe(true)
    expect(far.every((f) => !f.crystal)).toBe(true)
  })

  it('starts every flake inside the area', () => {
    const random = randomFrom(7)
    for (let i = 0; i < 100; i++) {
      const f = makeFlake(random, 400, 300)
      expect(f.x).toBeGreaterThanOrEqual(0)
      expect(f.x).toBeLessThanOrEqual(400)
      expect(f.y).toBeGreaterThanOrEqual(0)
      expect(f.y).toBeLessThanOrEqual(300)
    }
  })
})

describe('stepFlake', () => {
  it('falls and sways rather than dropping straight down', () => {
    const f = makeFlake(randomFrom(3), 400, 300)
    const xs = []
    let t = 0
    for (let i = 0; i < 120; i++) {
      t += 1 / 60
      stepFlake(f, 1 / 60, t, 0)
      xs.push(f.x)
    }
    const startY = makeFlake(randomFrom(3), 400, 300).y
    expect(f.y).toBeGreaterThan(startY)
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(1)
  })
})

describe('wrapFlake', () => {
  it('sends a flake that fell out the bottom back to the top', () => {
    const f = { x: 50, y: 400, size: 2 }
    wrapFlake(f, () => 0.5, 400, 300)
    expect(f.y).toBeLessThan(0)
    expect(f.x).toBe(200)
  })

  it('wraps flakes blown off one side to the other', () => {
    const f = { x: 420, y: 10, size: 2 }
    wrapFlake(f, () => 0.5, 400, 300)
    expect(f.x).toBeLessThan(0)
  })
})

describe('patchFade', () => {
  it('is full at the centre, nothing at the edge, and smooth between', () => {
    expect(patchFade(0, 100)).toBe(1)
    expect(patchFade(100, 100)).toBe(0)
    expect(patchFade(150, 100)).toBe(0)
    expect(patchFade(70, 100)).toBeGreaterThan(patchFade(85, 100))
  })

  it('stays at full strength across the middle of the patch', () => {
    expect(patchFade(PATCH_SOLID * 100, 100)).toBe(1)
    expect(patchFade(PATCH_SOLID * 100 - 10, 100)).toBe(1)
  })
})

describe('patchFlake', () => {
  it('is nearer and faster than the gentle snow, so the patch stands out', () => {
    const random = randomFrom(5)
    for (let i = 0; i < 200; i++) {
      const f = patchFlake(random, 200)
      expect(f.depth).toBeGreaterThanOrEqual(0.35)
      expect(f.fall).toBeGreaterThan(18 + 0.35 * 62)
      expect(f.x).toBeLessThanOrEqual(200)
    }
  })
})

describe('windAt', () => {
  it('stays a gentle breeze', () => {
    for (let t = 0; t < 600; t += 0.5) expect(Math.abs(windAt(t))).toBeLessThan(30)
  })
})
