import { describe, expect, it } from 'vitest'
import letters from './snowLetters.json'
import { snowLevel } from './snowLevel.js'

describe('snowLevel', () => {
  it('shows no snow for none or not reported', () => {
    expect(snowLevel(null)).toBeNull()
    expect(snowLevel(undefined)).toBeNull()
    expect(snowLevel(0)).toBeNull()
  })
  it('gets deeper with more snow', () => {
    expect([1, 5, 12].map(snowLevel)).toEqual(['light', 'medium', 'deep'])
  })
})

it('has snow drawn for every letter in the resort names', () => {
  const names = [
    'Horseshoe Resort', 'Snow Valley', 'Mount St. Louis Moonstone', 'Blue Mountain Resort',
    'Chicopee', 'Boler Mountain', 'Glen Eden', 'Ski Lakeridge', 'Dagmar Ski Resort',
    'Batawa Ski Hill', "Sir Sam's Ski & Ride", 'Brimacombe',
  ]
  const missing = [...new Set(names.join('').replaceAll(' ', ''))].filter((c) => !letters[c])
  expect(missing).toEqual([])
})
