// Day or night (D23): night runs from sunset to sunrise in Toronto.
// index.html sets the first theme before the page paints (see vite.config.js);
// startThemeClock() keeps it right while the page stays open.
import { isNight } from './daylight.js'

// The browser bar colour on phones, per theme (the top of the sky)
export const THEME_COLORS = { day: '#6f93e6', night: '#10163a' }

const CHECK_EVERY_MS = 60 * 1000

// ?theme=day or ?theme=night pins the theme, for testing
export function themeOverride(search) {
  const theme = new URLSearchParams(search).get('theme')
  return theme === 'day' || theme === 'night' ? theme : null
}

export function themeAt(date, override = null) {
  return override ?? (isNight(date) ? 'night' : 'day')
}

export function applyTheme(theme) {
  const root = document.documentElement
  if (theme === 'night') root.dataset.theme = 'night'
  else delete root.dataset.theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[theme])
}

// Check every minute, and when the tab is shown again (timers sleep in hidden tabs)
export function startThemeClock() {
  const override = themeOverride(window.location.search)
  const update = () => applyTheme(themeAt(new Date(), override))
  update()
  setInterval(update, CHECK_EVERY_MS)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') update()
  })
}
