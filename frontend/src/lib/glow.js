// How big the glow behind an open pin is at night (D23): more runs open, bigger glow.
// 34 px + 110 px x runs open / runs total; the smallest glow when runs aren't reported.
const MIN = 34
const RANGE = 110

export function glowSize(report) {
  const open = report?.runs_open
  const total = report?.runs_total
  if (open == null || !total) return MIN
  const share = Math.min(1, Math.max(0, open / total))
  return Math.round(MIN + RANGE * share)
}
