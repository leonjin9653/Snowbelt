import { useEffect, useRef, useState } from 'react'
import { clampTop, isTap, settleStop, stopTops, tapStop } from '../lib/sheet.js'

export const PHONE_QUERY = '(max-width: 760px)'

// The screen's height and the home-bar safe area, kept up to date on resize
function useScreen() {
  const probe = useRef(null)
  const [screen, setScreen] = useState(() => ({ height: window.innerHeight, safe: 0 }))
  useEffect(() => {
    const measure = () =>
      setScreen({ height: window.innerHeight, safe: probe.current?.offsetHeight ?? 0 })
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [])
  return [screen, probe]
}

// On phones (760px and narrower) the list or panel is a sheet over the full-screen
// map, at one of three heights: full, half (where it opens) or down. Drag it by its
// header or the grab bar; a slow drag settles at the nearest height, a flick goes one
// height, and under 6px is a tap. On desktop this is just the sidebar's box.
export function BottomSheet({ phone, stop, onStop, children }) {
  const box = useRef(null)
  const drag = useRef(null)
  const [dragTop, setDragTop] = useState(null)
  const [screen, probe] = useScreen()
  const tops = stopTops(screen.height, screen.safe)

  if (!phone) {
    return (
      <div className="side-box" ref={box}>
        {children}
      </div>
    )
  }

  const onPointerDown = (event) => {
    // Only the header and the grab bar move the sheet; the list scrolls as usual
    if (!event.target.closest('.sky, .sheet-grab') || event.button > 0) return
    if (!event.isPrimary) return // a second finger: the first one is moving it
    drag.current = {
      id: event.pointerId,
      startY: event.clientY,
      startTop: tops[stop],
      moved: false,
      samples: [{ y: event.clientY, t: event.timeStamp }],
    }
  }

  const onPointerMove = (event) => {
    const d = drag.current
    if (!d || d.id !== event.pointerId) return
    const distance = event.clientY - d.startY
    if (!d.moved && isTap(distance)) return
    if (!d.moved) {
      d.moved = true
      try {
        box.current.setPointerCapture(event.pointerId) // keep getting moves off the sheet
      } catch {
        // the pointer is already gone; the drag still ends on pointerup
      }
    }
    d.samples = [...d.samples, { y: event.clientY, t: event.timeStamp }].filter(
      (s) => event.timeStamp - s.t < 100,
    )
    setDragTop(clampTop(d.startTop + distance, tops))
  }

  const onPointerUp = (event) => {
    const d = drag.current
    if (!d || d.id !== event.pointerId) return
    drag.current = null
    if (!d.moved) return // a tap: buttons in the header get their click as usual
    const first = d.samples[0]
    const time = event.timeStamp - first.t
    const velocity = time > 0 ? (event.clientY - first.y) / time : 0
    const top = clampTop(d.startTop + event.clientY - d.startY, tops)
    setDragTop(null)
    onStop(settleStop(top, velocity, tops, stop))
    // A drag that ended on a button must not also press it. The browser sends that
    // click straight after this event, so the guard only needs to last until then.
    const guard = (e) => {
      e.stopPropagation()
      e.preventDefault()
    }
    window.addEventListener('click', guard, { capture: true })
    setTimeout(() => window.removeEventListener('click', guard, { capture: true }), 0)
  }

  // The browser took the gesture over (or the pointer vanished). Its position then is
  // often 0, so don't settle from it: go back to where the sheet was.
  const onPointerCancel = (event) => {
    if (drag.current?.id !== event.pointerId) return
    drag.current = null
    setDragTop(null)
  }

  const top = dragTop ?? tops[stop]
  const expanded = stop === 'full'

  return (
    <div
      className={`side-box sheet${dragTop != null ? ' sheet--dragging' : ''}`}
      ref={box}
      style={{ '--sheet-top': `${top}px`, '--sheet-gap': `${top - tops.full}px` }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
    >
      <button
        type="button"
        className="sheet-grab"
        aria-expanded={expanded}
        aria-label={expanded ? 'Show less of the list' : 'Show more of the list'}
        onClick={() => onStop(tapStop(stop))}
      >
        <span className="sheet-grab__bar" aria-hidden="true" />
      </button>
      {children}
      <span className="sheet-safe-probe" ref={probe} aria-hidden="true" />
    </div>
  )
}
