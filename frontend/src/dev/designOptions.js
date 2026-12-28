// Open design choices Leon compares on the live site (dev only, deleted once he picks).
// The first option of each is what a production build would use.
import { useSyncExternalStore } from 'react'

export const DESIGN_OPTIONS = {
  snowReach: {
    label: 'Snow around resorts',
    options: [
      ['180px', 'Small'],
      ['260px', 'Larger'],
    ],
  },
  fogLength: {
    label: 'Fog on first load',
    options: [
      ['1.6s', '1.6 s'],
      ['2.2s', '2.2 s'],
    ],
  },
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
  return useSyncExternalStore(subscribe, () => getDesignOption(name))
}
