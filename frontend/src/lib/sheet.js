// The phone bottom sheet's maths (D23, step 7). Heights are "tops": how far the
// sheet's top edge sits from the top of the screen, in px.

export const STOPS = ['full', 'half', 'down'] // top to bottom
const FULL_TOP = 64
const HALF_SHARE = 0.48
const DOWN_SHOWS = 118 // the header's height when the sheet is down
const TAP_PX = 6
const FLICK = 0.5 // px per ms; faster than this, a drag counts as a flick

// Always in order (full <= half <= down), even on a very short screen
export function stopTops(screenHeight, safeBottom = 0) {
  const down = Math.max(FULL_TOP, screenHeight - DOWN_SHOWS - safeBottom)
  const half = Math.min(down, Math.max(FULL_TOP, Math.round(screenHeight * HALF_SHARE)))
  return { full: FULL_TOP, half, down }
}

export function clampTop(top, tops) {
  return Math.min(tops.down, Math.max(tops.full, top))
}

// Where the sheet goes when the finger lifts. velocity: px per ms, positive is down.
export function settleStop(top, velocity, tops, from) {
  if (Math.abs(velocity) >= FLICK) {
    const i = STOPS.indexOf(from) + Math.sign(velocity)
    return STOPS[Math.min(STOPS.length - 1, Math.max(0, i))]
  }
  return STOPS.reduce((best, stop) =>
    Math.abs(tops[stop] - top) < Math.abs(tops[best] - top) ? stop : best,
  )
}

export const isTap = (distance) => Math.abs(distance) < TAP_PX

export const tapStop = (stop) => (stop === 'half' ? 'full' : 'half')
