import { expect, it } from 'vitest'
import { glowSize } from './glow.js'

it.each([
  ['all runs open', { runs_open: 40, runs_total: 40 }, 144],
  ['half open', { runs_open: 10, runs_total: 20 }, 89],
  ['3 of 25 (Horseshoe on Dec 27)', { runs_open: 3, runs_total: 25 }, 47],
  ['runs not reported', { runs_open: null, runs_total: 25 }, 34],
  ['total of 0', { runs_open: 0, runs_total: 0 }, 34],
  ['no report', null, 34],
])('%s', (_, report, size) => {
  expect(glowSize(report)).toBe(size)
})
