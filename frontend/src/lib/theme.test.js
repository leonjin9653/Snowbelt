import { describe, expect, it } from 'vitest'
import { themeAt, themeOverride } from './theme.js'

describe('themeOverride', () => {
  it('reads ?theme=day and ?theme=night', () => {
    expect(themeOverride('?theme=day')).toBe('day')
    expect(themeOverride('?resort=dagmar&theme=night')).toBe('night')
  })
  it('ignores anything else', () => {
    expect(themeOverride('')).toBeNull()
    expect(themeOverride('?theme=dark')).toBeNull()
  })
})

describe('themeAt', () => {
  const noon = new Date('2026-12-27T12:00:00-05:00')
  const evening = new Date('2026-12-27T19:00:00-05:00')
  it('follows the sun', () => {
    expect(themeAt(noon)).toBe('day')
    expect(themeAt(evening)).toBe('night')
  })
  it('lets the override win', () => {
    expect(themeAt(noon, 'night')).toBe('night')
    expect(themeAt(evening, 'day')).toBe('day')
  })
})
