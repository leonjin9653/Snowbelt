import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  DEFAULT_WIDTH,
  MAX_WIDTH,
  MIN_WIDTH,
  clampWidth,
  readHidden,
  readWidth,
  saveHidden,
  saveWidth,
  widthAfterKey,
} from './sidebar.js'

// The tests run outside a browser, so give them a small stand-in for localStorage
beforeEach(() => {
  const store = new Map()
  vi.stubGlobal('localStorage', {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, String(value)),
  })
})

describe('clampWidth', () => {
  it('keeps the sidebar between its smallest and largest width', () => {
    expect(clampWidth(100)).toBe(MIN_WIDTH)
    expect(clampWidth(9999)).toBe(MAX_WIDTH)
    expect(clampWidth(412.6)).toBe(413)
  })
})

describe('widthAfterKey', () => {
  it('steps with the arrows and jumps with Home and End', () => {
    expect(widthAfterKey(400, 'ArrowLeft')).toBe(380)
    expect(widthAfterKey(400, 'ArrowRight')).toBe(420)
    expect(widthAfterKey(400, 'Home')).toBe(MIN_WIDTH)
    expect(widthAfterKey(400, 'End')).toBe(MAX_WIDTH)
    expect(widthAfterKey(MIN_WIDTH, 'ArrowLeft')).toBe(MIN_WIDTH)
    expect(widthAfterKey(400, 'Enter')).toBe(null)
  })
})

describe('remembering', () => {
  it('starts at the default width, shown', () => {
    expect(readWidth()).toBe(DEFAULT_WIDTH)
    expect(readHidden()).toBe(false)
  })

  it('remembers the width and whether it is hidden', () => {
    saveWidth(450)
    saveHidden(true)
    expect(readWidth()).toBe(450)
    expect(readHidden()).toBe(true)
  })

  it('ignores a saved width outside the limits', () => {
    localStorage.setItem('snowbelt-sidebar-width', '5000')
    expect(readWidth()).toBe(MAX_WIDTH)
  })
})
