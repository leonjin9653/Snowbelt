// Day or night (D23). By default ("auto") night runs from sunset to sunrise in Toronto;
// a visitor can pick light or dark instead, remembered on their device.
// index.html sets the first theme before the page paints (see vite.config.js);
// startThemeClock() keeps it right while the page stays open.
import { isNight } from './daylight.js'

// The browser bar colour on phones, per theme (the top of the sky)
export const THEME_COLORS = { day: '#6f93e6', night: '#10163a' }

// The visitor's choice: 'auto', 'day' or 'night'. vite.config.js reads the same key.
export const PREFERENCE_KEY = 'snowbelt-theme'
const PREFERENCE_EVENT = 'snowbelt-theme-change'
const CHECK_EVERY_MS = 60 * 1000

// ?theme=day or ?theme=night pins the theme, for testing
export function themeOverride(search) {
  const theme = new URLSearchParams(search).get('theme')
  return theme === 'day' || theme === 'night' ? theme : null
}

// What wins: the address (?theme=), then the visitor's choice, then the sun (null)
export function chosenTheme(search, preference) {
  const fromAddress = themeOverride(search)
  if (fromAddress) return fromAddress
  return preference === 'day' || preference === 'night' ? preference : null
}

export function themeAt(date, override = null) {
  return override ?? (isNight(date) ? 'night' : 'day')
}

let unsaved = null // the choice, when this device wouldn't save it

export function readPreference() {
  if (unsaved) return unsaved
  try {
    return localStorage.getItem(PREFERENCE_KEY) ?? 'auto'
  } catch {
    return 'auto' // storage blocked (some private modes): stay on auto
  }
}

export function applyTheme(theme) {
  const root = document.documentElement
  if (theme === 'night') root.dataset.theme = 'night'
  else delete root.dataset.theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[theme])
}

function update() {
  applyTheme(themeAt(new Date(), chosenTheme(window.location.search, readPreference())))
}

export function setPreference(preference) {
  try {
    if (preference === 'auto') localStorage.removeItem(PREFERENCE_KEY)
    else localStorage.setItem(PREFERENCE_KEY, preference)
    unsaved = null
  } catch {
    unsaved = preference // storage blocked: the choice applies until the page closes
  }
  update()
  window.dispatchEvent(new Event(PREFERENCE_EVENT))
}

export function onPreferenceChange(callback) {
  window.addEventListener(PREFERENCE_EVENT, callback)
  window.addEventListener('storage', callback) // a choice made in another tab
  return () => {
    window.removeEventListener(PREFERENCE_EVENT, callback)
    window.removeEventListener('storage', callback)
  }
}

// Check every minute, and when the tab is shown again (timers sleep in hidden tabs)
export function startThemeClock() {
  update()
  setInterval(update, CHECK_EVERY_MS)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') update()
  })
  window.addEventListener('storage', update)
}
