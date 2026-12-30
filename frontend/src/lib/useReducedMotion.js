import { useMediaQuery } from './useMediaQuery.js'

// True when the visitor asks their device for less motion; follows the setting if it changes
export function useReducedMotion() {
  return useMediaQuery('(prefers-reduced-motion: reduce)')
}
