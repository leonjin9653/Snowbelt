import { describe, expect, it } from 'vitest'
import { eddies, swirlWind } from './fogSwirl.js'

const field = { width: 1200, height: 800, lift: 1 }

describe('swirlWind', () => {
  it('turns the two eddies opposite ways', () => {
    const [a, b] = eddies(1200, 800)
    // straight above each eddy's centre, the wind blows sideways, in opposite directions
    const [leftX] = swirlWind(a.x, a.y - 150, 0, field)
    const [rightX] = swirlWind(b.x, b.y - 150, 0, field)
    expect(Math.sign(leftX)).toBe(-Math.sign(rightX))
  })

  it('pulls flakes in before the lift and carries them up after it', () => {
    const [a] = eddies(1200, 800)
    const x = a.x - 200 // left of the left eddy, so it's the nearer one
    const [before] = swirlWind(x, a.y, 0.5, field)
    expect(before).toBeGreaterThan(0) // towards the eddy (to the right)
    const [, upward] = swirlWind(x, a.y, 1.8, field)
    expect(upward).toBeLessThan(0) // screen y points down, so negative is up
  })
})
