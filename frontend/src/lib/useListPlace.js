import { useLayoutEffect, useRef } from 'react'

// Keeps your place in the list: a hill's panel opens at its top, and going back (by the
// button or the browser's Back) returns the list to where it was, with keyboard focus on
// the hill you just looked at. Returns the ref and the onScroll for the scrolling column.
// A layout effect runs before the browser paints, so the list never shows at the wrong
// place first.
export function useListPlace(selectedSlug) {
  const side = useRef(null)
  const listTop = useRef(0)
  const lastSlug = useRef(selectedSlug)

  useLayoutEffect(() => {
    const before = lastSlug.current
    lastSlug.current = selectedSlug
    if (!side.current || before === selectedSlug) return
    side.current.scrollTop = selectedSlug ? 0 : listTop.current
    if (!selectedSlug) {
      side.current.querySelector(`[data-slug="${CSS.escape(before)}"]`)?.focus({ preventScroll: true })
    }
  }, [selectedSlug])

  const onScroll = () => {
    if (!selectedSlug) listTop.current = side.current.scrollTop
  }
  return [side, onScroll]
}
