import { useEffect } from 'react'

// Soft clouds of fog. drift: which way it comes in and leaves (left, right, or up,
// which swells in place). light: the brighter wisps on top.
const CLOUDS = [
  { drift: 'up', left: 0, top: -5, width: 100, height: 110 },
  { drift: 'left', left: -25, top: -20, width: 90, height: 80 },
  { drift: 'right', left: 30, top: -25, width: 95, height: 85 },
  { drift: 'left', left: -30, top: 35, width: 95, height: 90 },
  { drift: 'right', left: 28, top: 30, width: 100, height: 95 },
  { drift: 'right', left: 20, top: -6, width: 90, height: 36, light: true },
  { drift: 'left', left: -15, top: 62, width: 85, height: 34, light: true },
  { drift: 'left', left: 10, top: 30, width: 70, height: 26, light: true },
]

// The first visit: the loading screen stays until the data arrives, then fog drifts in
// from both sides, covers it, and lifts off the map. Nothing waits for the fog: it is
// see-through to clicks, and it only starts once the data is ready.
export function FogIntro({ lifting, length, onDone, children }) {
  useEffect(() => {
    if (!lifting) return
    const timer = setTimeout(onDone, parseFloat(length) * 1000 + 100)
    return () => clearTimeout(timer)
  }, [lifting, length, onDone])

  return (
    <div
      className={`fog-intro${lifting ? ' fog-intro--lifting' : ''}`}
      style={{ '--fog-length': length }}
    >
      {children}
      <div className="fog-intro__veil" aria-hidden="true" />
      <div className="fog-intro__clouds" aria-hidden="true">
        {CLOUDS.map((c, i) => (
          <span
            key={i}
            className={`fog-cloud fog-cloud--${c.drift}${c.light ? ' fog-cloud--light' : ''}`}
            style={{
              left: `${c.left}%`,
              top: `${c.top}%`,
              width: `${c.width}%`,
              height: `${c.height}%`,
            }}
          />
        ))}
      </div>
    </div>
  )
}
