import { describe, expect, it, vi } from 'vitest'
import { chosenTheme, themeAt, themeOverride, readPreference, setPreference } from './theme.js'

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

describe('chosenTheme', () => {
  it('uses the saved choice when the address has none', () => {
    expect(chosenTheme('', 'night')).toBe('night')
    expect(chosenTheme('', 'day')).toBe('day')
  })
  it('follows the sun on auto or with nothing saved', () => {
    expect(chosenTheme('', 'auto')).toBeNull()
    expect(chosenTheme('', null)).toBeNull()
    expect(chosenTheme('', 'purple')).toBeNull()
  })
  it('lets ?theme= in the address win over the saved choice', () => {
    expect(chosenTheme('?theme=day', 'night')).toBe('day')
  })
})

describe('the saved choice', () => {
  it('still applies when this device blocks storage', () => {
    const blocked = () => {
      throw new Error('blocked')
    }
    vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked, removeItem: blocked })
    vi.stubGlobal('document', { documentElement: { dataset: {} }, querySelector: () => null })
    vi.stubGlobal('window', { location: { search: '' }, dispatchEvent: () => {} })
    expect(readPreference()).toBe('auto')
    setPreference('night')
    expect(readPreference()).toBe('night')
    expect(document.documentElement.dataset.theme).toBe('night')
    vi.unstubAllGlobals()
  })
})
