// Open design choices Leon compares on the live site (dev only, deleted once he picks).
// The first option of each is what a production build would use.
import { useSyncExternalStore } from 'react'

// Empty when nothing is open: the switcher then doesn't show
export const DESIGN_OPTIONS = {
  trick: { label: 'Snowman’s trick', options: [['hat', 'Hat hop'], ['flip', 'Backflip']] },
}

const EVENT = 'design-option'
const storageKey = (name) => `snowbelt-design:${name}`

export function getDesignOption(name) {
  const fallback = DESIGN_OPTIONS[name].options[0][0]
  if (!import.meta.env.DEV) return fallback
  return localStorage.getItem(storageKey(name)) ?? fallback
}

export function setDesignOption(name, value) {
  localStorage.setItem(storageKey(name), value)
  window.dispatchEvent(new Event(EVENT))
}

function subscribe(onChange) {
  window.addEventListener(EVENT, onChange)
  return () => window.removeEventListener(EVENT, onChange)
}

export function useDesignOption(name) {
  return useSyncExternalStore(
    subscribe,
    () => getDesignOption(name),
    () => DESIGN_OPTIONS[name].options[0][0],
  )
}
