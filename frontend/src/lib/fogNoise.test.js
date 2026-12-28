import { describe, expect, it } from 'vitest'
import { fbm, valueNoise } from './fogNoise.js'

describe('fog noise', () => {
  it('stays between 0 and 1', () => {
    for (let i = 0; i < 500; i++) {
      const n = fbm(i * 0.37, i * 0.11, 4)
      expect(n).toBeGreaterThanOrEqual(0)
      expect(n).toBeLessThanOrEqual(1)
    }
  })

  it('is the same for the same seed and point, and smooth between points', () => {
    expect(valueNoise(2.5, 3.25, 9)).toBe(valueNoise(2.5, 3.25, 9))
    expect(Math.abs(valueNoise(2.5, 3.25, 9) - valueNoise(2.501, 3.25, 9))).toBeLessThan(0.01)
  })

  it('changes with the seed', () => {
    expect(fbm(1.3, 2.7, 1)).not.toBe(fbm(1.3, 2.7, 2))
  })
})
