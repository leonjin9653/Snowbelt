import { useSyncExternalStore } from 'react'

// true while a CSS media query matches, e.g. useMediaQuery('(max-width: 760px)')
export function useMediaQuery(query) {
  return useSyncExternalStore(
    (onChange) => {
      const media = window.matchMedia(query)
      media.addEventListener('change', onChange)
      return () => media.removeEventListener('change', onChange)
    },
    () => window.matchMedia(query).matches,
    () => false, // no screen when a resort page is built; the browser then measures
  )
}
