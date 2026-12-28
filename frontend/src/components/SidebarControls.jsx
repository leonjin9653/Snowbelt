import { useRef } from 'react'
import { MAX_WIDTH, MIN_WIDTH, clampWidth, widthAfterKey } from '../lib/sidebar.js'

// Desktop only: drag the sidebar's edge to make it wider or narrower, or hide it
// completely with the tab on its edge (the same tab brings it back).
export function SidebarControls({ width, hidden, onWidth, onResizing, onHidden }) {
  const dragging = useRef(false)

  const onPointerDown = (event) => {
    if (event.button > 0) return
    dragging.current = true
    event.currentTarget.setPointerCapture(event.pointerId)
    onResizing(true)
  }
  const onPointerMove = (event) => {
    if (!dragging.current) return
    // The sidebar starts at the left edge of the window, so its width is the pointer's x
    onWidth(clampWidth(event.clientX))
  }
  const onPointerUp = () => {
    if (!dragging.current) return
    dragging.current = false
    onResizing(false)
  }
  const onKeyDown = (event) => {
    const next = widthAfterKey(width, event.key)
    if (next == null) return
    event.preventDefault()
    onWidth(next)
  }

  return (
    <>
      {!hidden && (
        <div
          className="side-resize"
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize the list"
          aria-valuemin={MIN_WIDTH}
          aria-valuemax={MAX_WIDTH}
          aria-valuenow={width}
          tabIndex={0}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onKeyDown={onKeyDown}
        />
      )}
      <button
        type="button"
        className="side-toggle"
        aria-expanded={!hidden}
        aria-label={hidden ? 'Show the list' : 'Hide the list'}
        title={hidden ? 'Show the list' : 'Hide the list'}
        onClick={() => onHidden(!hidden)}
      >
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
          <path d={hidden ? 'M6 3l5 5-5 5' : 'M10 3L5 8l5 5'} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </>
  )
}
