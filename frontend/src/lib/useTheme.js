import { useSyncExternalStore } from 'react'

// 'day' or 'night', following data-theme on <html> (set by lib/theme.js).
// useSyncExternalStore lets React read a value that lives outside React and
// re-render when it changes; a MutationObserver tells it when the attribute moves.
function subscribe(onChange) {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  return () => observer.disconnect()
}

function currentTheme() {
  return document.documentElement.dataset.theme === 'night' ? 'night' : 'day'
}

export function useTheme() {
  return useSyncExternalStore(subscribe, currentTheme)
}
