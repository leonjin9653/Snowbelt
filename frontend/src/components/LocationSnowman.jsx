import { useEffect, useState } from 'react'
import { saveSnowmanAnswered, saveSnowmanShown } from '../lib/place.js'
import { useReducedMotion } from '../lib/useReducedMotion.js'
import { Snowman } from './Snowman.jsx'

const LEAVE_MS = 950 // the hop or head shake, then sinking into the snow

// Pops out of the snow once, asks whether to sort hills nearest first, and sinks back
// into the snow after either answer. Location is only asked for after "Yes" (D7).
// He remembers: after an answer he never asks again, and without one he waits for the
// next visit (D30).
export function LocationSnowman({ onLocate, onDone }) {
  const [leaving, setLeaving] = useState(null) // 'yes' | 'no'
  const reduced = useReducedMotion()
  useEffect(saveSnowmanShown, [])

  const answer = (yes) => {
    if (leaving) return
    setLeaving(yes ? 'yes' : 'no')
    saveSnowmanAnswered()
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
        <p className="snowman__small">
          Rounded to about 1 km, and kept until you close this tab. <a href="/privacy">Privacy</a>
        </p>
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
