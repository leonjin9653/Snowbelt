import { describe, expect, it } from 'vitest'
import { periodOn, periodText } from './visitHours.js'

const holiday = { from: '2027-02-15', until: '2027-02-15' }
const winter = { from: '2027-01-06', until: '2027-03-13' }
const usual = { hours: [] }

describe('periodOn', () => {
  it('includes the first and last day, and nothing outside them', () => {
    expect(periodOn([winter], '2027-01-05')).toBeNull()
    expect(periodOn([winter], '2027-01-06')).toBe(winter)
    expect(periodOn([winter], '2027-03-13')).toBe(winter)
    expect(periodOn([winter], '2027-03-14')).toBeNull()
  })
  it('takes the first match, so a holiday listed first wins', () => {
    expect(periodOn([holiday, winter], '2027-02-15')).toBe(holiday)
    expect(periodOn([holiday, winter], '2027-02-16')).toBe(winter)
  })
  it('with no date yet, only a usual week applies', () => {
    expect(periodOn([winter], null)).toBeNull()
    expect(periodOn([winter, usual], null)).toBe(usual)
  })
  it('handles a hill with no periods', () => {
    expect(periodOn([], '2027-01-06')).toBeNull()
    expect(periodOn(undefined, '2027-01-06')).toBeNull()
  })
})

describe('periodText', () => {
  it('names one day, one month or two', () => {
    expect(periodText(holiday)).toBe('February 15')
    expect(periodText({ from: '2027-01-05', until: '2027-01-30' })).toBe('January 5 to 30')
    expect(periodText({ from: '2026-12-31', until: '2027-01-03' })).toBe('December 31 to January 3')
    expect(periodText(usual)).toBeNull()
  })
})
