import { describe, expect, it } from 'vitest'
import { FLIGHT_BOX, LOOP, pieceAt, rideStyles, RUN } from './rideMotion.js'

const PIECES = ['board', 'body', 'head', 'hat']

describe('the snowman’s jump', () => {
  it('starts and ends in one piece, so the loop never jumps', () => {
    for (const name of PIECES) {
      for (const t of [0, LOOP]) {
        const { x, y, turn } = pieceAt(name, t)
        expect(Math.abs(x)).toBeLessThan(0.1)
        expect(Math.abs(y)).toBeLessThan(0.1)
        expect(Math.abs(turn % 360)).toBeLessThan(0.1)
      }
    }
  })

  it('never teleports a piece between two frames', () => {
    for (const name of PIECES) {
      for (let t = 0; t < LOOP; t += 1 / 60) {
        const a = pieceAt(name, t)
        const b = pieceAt(name, t + 1 / 60)
        expect(Math.hypot(b.x - a.x, b.y - a.y), `${name} at ${t.toFixed(2)}`).toBeLessThan(12)
        expect(Math.abs(b.turn - a.turn), `${name} at ${t.toFixed(2)}`).toBeLessThan(35)
      }
    }
  })

  it('keeps every piece inside the drawing’s box, or iPhones crop it', () => {
    const [left, top, width, height] = FLIGHT_BOX
    // Each piece's middle in the drawing, and how far it reaches from there at any angle
    const sizes = { board: [40, 93, 52], body: [40, 70, 44], head: [40, 36, 58], hat: [40, 16, 18] }
    for (const [name, [cx, cy, reach]] of Object.entries(sizes)) {
      for (let t = 0; t < LOOP; t += 1 / 60) {
        const { x, y, turn } = pieceAt(name, t)
        // The board is long and thin, so how tall it is depends on its angle
        const tall = name === 'board' ? 6 + reach * Math.abs(Math.sin((turn * Math.PI) / 180)) : reach
        const where = `${name} at ${t.toFixed(2)}`
        expect(cx + x - reach, where).toBeGreaterThan(left)
        expect(cx + x + reach, where).toBeLessThan(left + width)
        expect(cy + y - tall, where).toBeGreaterThan(top)
        expect(cy + y + tall, where).toBeLessThan(top + height)
      }
    }
  })

  it('lands from the bottom up: board, body, head, hat', () => {
    const landed = PIECES.map((name) => {
      let t = 2
      while (pieceAt(name, t).y < -10) t += 0.01
      return t
    })
    expect(landed).toEqual([...landed].sort((a, b) => a - b))
  })

  it('writes CSS without a broken number in it', () => {
    const css = rideStyles()
    expect(css).not.toMatch(/NaN|undefined|Infinity|e-\d/)
    expect(css).toContain(`100% { transform: translateX(-${RUN}px) }`)
  })
})
