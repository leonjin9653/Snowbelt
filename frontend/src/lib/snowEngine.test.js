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

// ---------- The whole field, with a stand-in canvas (Dec 28 review) ----------
// Tests run without a browser, so a fake 2D canvas records nothing and draws nothing.

import { afterEach, beforeEach, vi } from 'vitest'
import { SnowField } from './snowEngine.js'

function fakeContext() {
  const calls = { drawImage: 0, createRadialGradient: 0 }
  const gradient = { addColorStop: () => {} }
  return new Proxy(
    { calls },
    {
      get(target, name) {
        if (name in target) return target[name]
        if (name === 'createRadialGradient') return () => (calls.createRadialGradient++, gradient)
        if (name === 'drawImage') return () => calls.drawImage++
        return () => {}
      },
      set: () => true,
    },
  )
}

function fakeCanvas() {
  const context = fakeContext()
  return { style: {}, width: 0, height: 0, getContext: () => context }
}

describe('SnowField', () => {
  beforeEach(() => {
    vi.stubGlobal('document', { createElement: () => fakeCanvas() })
    vi.stubGlobal('window', { devicePixelRatio: 3 })
    vi.stubGlobal('requestAnimationFrame', () => 1)
    vi.stubGlobal('cancelAnimationFrame', () => {})
  })
  afterEach(() => vi.unstubAllGlobals())

  const finite = (f) => Number.isFinite(f.x) && Number.isFinite(f.y)

  it('survives being measured at 0 x 0 (a hidden or not-yet-laid-out parent)', () => {
    const field = new SnowField(fakeCanvas())
    field.resize(0, 0)
    field.setCount(50)
    field.resize(0, 0) // ResizeObserver often reports the same size again
    field.resize(800, 600)
    expect(field.flakes.every(finite)).toBe(true)
    field.draw(1 / 60)
    expect(field.flakes.every(finite)).toBe(true)
  })

  it('keeps flakes where they were, in proportion, when the area resizes', () => {
    const field = new SnowField(fakeCanvas())
    field.resize(400, 300)
    field.setCount(30)
    const before = field.flakes.map((f) => [f.x / 400, f.y / 300])
    field.resize(800, 600)
    field.flakes.forEach((f, i) => {
      expect(f.x / 800).toBeCloseTo(before[i][0], 6)
      expect(f.y / 600).toBeCloseTo(before[i][1], 6)
    })
  })

  it('caps the pixel ratio at 2, so 3x phones do not draw 9x the pixels', () => {
    const canvas = fakeCanvas()
    const field = new SnowField(canvas)
    field.resize(400, 300)
    expect(canvas.width).toBe(800)
    expect(canvas.height).toBe(600)
  })

  it('never lets a flake escape after a long run with gusts', () => {
    const field = new SnowField(fakeCanvas())
    field.resize(500, 400)
    field.setCount(120)
    for (let i = 0; i < 20000; i++) {
      field.t += 1 / 30
      field.draw(1 / 30)
    }
    for (const f of field.flakes) {
      const edge = f.size * 2 + 4 + 40 // one frame of travel past the wrap line at most
      expect(f.x).toBeGreaterThan(-edge)
      expect(f.x).toBeLessThan(500 + edge)
      expect(f.y).toBeGreaterThan(-edge)
      expect(f.y).toBeLessThan(400 + edge)
    }
  })

  it('can drop to no flakes and grow back', () => {
    const field = new SnowField(fakeCanvas())
    field.resize(500, 400)
    field.setCount(40)
    field.setCount(0)
    expect(field.flakes).toHaveLength(0)
    field.draw(1 / 60)
    field.setCount(10)
    expect(field.flakes).toHaveLength(10)
  })

  it('makes, rescales and forgets the snow around resorts as patches come and go', () => {
    let patches = [{ key: 'boler', x: 100, y: 100, radius: 50, count: 20 }]
    const field = new SnowField(fakeCanvas(), { haze: 'rgba(0,0,0,0.2)', getPatches: () => patches })
    field.resize(500, 400)
    field.draw(1 / 60)
    expect(field.patchFlakes.get('boler')).toHaveLength(20)
    // Zoomed in: the same flakes spread over the bigger patch
    patches = [{ key: 'boler', x: 100, y: 100, radius: 100, count: 20 }]
    field.draw(1 / 60)
    const flakes = field.patchFlakes.get('boler')
    expect(flakes.radius).toBe(100)
    expect(flakes.every(finite)).toBe(true)
    // It stopped snowing there
    patches = []
    field.draw(1 / 60)
    expect(field.patchFlakes.has('boler')).toBe(false)
  })

  it('handles a patch shrunk to almost nothing (zoomed far out)', () => {
    const patches = [{ key: 'a', x: 10, y: 10, radius: 4, count: 3 }]
    const field = new SnowField(fakeCanvas(), { getPatches: () => patches })
    field.resize(500, 400)
    for (let i = 0; i < 300; i++) field.draw(1 / 60)
    expect(field.patchFlakes.get('a').every(finite)).toBe(true)
  })

  it('stops cleanly and can start again', () => {
    const field = new SnowField(fakeCanvas())
    field.resize(500, 400)
    field.start()
    expect(field.frame).toBeTruthy()
    field.stop()
    expect(field.frame).toBeNull()
    field.start()
    expect(field.frame).toBeTruthy()
  })
})
