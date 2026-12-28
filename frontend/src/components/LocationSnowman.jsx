import { useState } from 'react'
import { useReducedMotion } from '../lib/useReducedMotion.js'

const LEAVE_MS = 950 // the hop or head shake, then sinking into the snow

// A small snowman, drawn for snowbelt: two snowballs, a hat, a scarf and stick arms
function Snowman() {
  return (
    <svg className="snowman__art" viewBox="0 0 80 100" aria-hidden="true">
      <g className="snowman__arm snowman__arm--left">
        <path d="M22 60 L4 50 M10 53 L6 45" />
      </g>
      <g className="snowman__arm snowman__arm--right">
        <path d="M58 60 L76 46 M70 51 L76 54" />
      </g>
      <circle className="snowman__ball" cx="40" cy="70" r="22" />
      <circle className="snowman__ball" cx="40" cy="36" r="15" />
      <circle className="snowman__coal" cx="40" cy="64" r="2" />
      <circle className="snowman__coal" cx="40" cy="74" r="2" />
      <path className="snowman__scarf" d="M27 46 Q40 54 53 46 L53 51 Q40 59 27 51 Z M45 51 L49 63 L44 64 L41 53 Z" />
      <g className="snowman__face">
        <circle className="snowman__eye" cx="35" cy="33" r="1.9" />
        <circle className="snowman__eye" cx="45" cy="33" r="1.9" />
        <path className="snowman__nose" d="M40 37 L51 39.5 L40 41 Z" />
        <path className="snowman__smile" d="M35 43 Q40 46 45 43" />
      </g>
      <path className="snowman__hat" d="M27 24 H53 V21 H49 V7 H31 V21 H27 Z" />
      <rect className="snowman__band" x="31" y="16" width="18" height="3" />
    </svg>
  )
}

// Pops out of the snow once, asks whether to sort hills nearest first, and sinks back
// into the snow after either answer. Location is only asked for after "Yes" (D7).
export function LocationSnowman({ onLocate, onDone }) {
  const [leaving, setLeaving] = useState(null) // 'yes' | 'no'
  const reduced = useReducedMotion()

  const answer = (yes) => {
    if (leaving) return
    setLeaving(yes ? 'yes' : 'no')
    if (yes) onLocate()
    setTimeout(onDone, reduced ? 0 : LEAVE_MS)
  }

  return (
    <div className={`snowman${leaving ? ` snowman--leaving snowman--${leaving}` : ''}`}>
      <div className="snowman__ground">
        <div className="snowman__body">
          <Snowman />
        </div>
        <span className="snowman__mound" aria-hidden="true" />
      </div>
      <section className="snowman__bubble" aria-label="Sort hills by distance">
        <p className="snowman__ask">Want the nearest hills first?</p>
        <p className="snowman__small">Your location is rounded to about 1 km and isn’t stored.</p>
        <div className="snowman__answers">
          <button type="button" className="snowman__yes" onClick={() => answer(true)}>
            Use my location
          </button>
          <button type="button" className="snowman__no" onClick={() => answer(false)}>
            No thanks
          </button>
        </div>
      </section>
    </div>
  )
}
