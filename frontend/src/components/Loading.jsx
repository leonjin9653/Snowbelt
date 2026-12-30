import { useEffect, useState } from 'react'
import skyArt from '../assets/sky-header.svg?raw'
import { useDesignOption } from '../dev/designOptions.js'
import { Aurora } from './Aurora.jsx'
import { SnowCanvas } from './SnowCanvas.jsx'
import { Snowman } from './Snowman.jsx'

const SLOW_AFTER_MS = 4000

// The same stars and treeline as the header (sky-header.svg), in separate layers so
// each can slide past at its own speed: far things slowly, near things faster
const STARS = skyArt.match(/<g fill="#fff"[\s\S]*?<\/g>/)[0]
// Three patches of the header's stars. Only the first keeps its row of close stars
// (cx 235): seen three times, it would give the repeat away.
const STAR_FIELD = ['translate(-30 118)', 'translate(770 40) scale(-1 1)', 'translate(300 175)']
  .map((at, i) => {
    const stars = i ? STARS.replace(/<circle cx="235"[^>]*><\/circle>/g, '') : STARS
    return `<g transform="${at}">${stars}</g>`
  })
  .join('')
const RIDGES = [...skyArt.matchAll(/<path d="([^"]+)" style="fill: var\(--ridge-(\w+)\)"/g)].map(
  // Each ridge drops to the ground just before its right end; go straight there instead,
  // or the copies would meet at a notch
  ([, d, name]) => ({ d: d.replace('L380 200Z', 'H380V200Z'), name }),
)

// One ridge, four times over: every second copy is mirrored so the ends always meet.
// Sliding it by two copies brings it back to where it started, so it loops unseen.
function Ridge({ name, d }) {
  return (
    <div className={`ridge ridge--${name}`}>
      <svg viewBox="0 145 1520 55" preserveAspectRatio="none">
        {[0, 1, 2, 3].map((i) => (
          <path key={i} d={d} transform={i % 2 ? `translate(${(i + 1) * 380} 0) scale(-1 1)` : `translate(${i * 380} 0)`} />
        ))}
      </svg>
    </div>
  )
}

const RUN = 1400 // px of hill that pass in one loop of the ride (loading.css)
const COPIES = [0, 1, 2, 3]

// The hill he rides, with one small ramp per loop. The ramp's lip is 35% along, which
// reaches him 35% through the loop, exactly when his jump starts.
function Hill() {
  return (
    <svg className="hill__snow" viewBox={`0 -100 ${RUN * 4} 700`} width={RUN * 4} height="700">
      {COPIES.map((i) => (
        <g key={i} transform={`translate(${i * RUN} 0)`}>
          <g className="hill__pines">
            <path d="M930 4 L947 -50 L964 4 Z M933 -14 L947 -62 L961 -14 Z" />
            <path d="M972 4 L984 -34 L996 4 Z" />
            <path d="M190 4 L203 -38 L216 4 Z" />
          </g>
          <path className="hill__ground" d={`M-1 600 V0 H330 C400 0 440 -10 490 -20 C500 -14 508 0 540 0 H${RUN + 1} V600 Z`} />
          <path className="hill__shade" d="M424 4 C450 -1 470 -8 489 -17 C497 -10 506 4 532 6 C500 12 450 10 424 4 Z" />
          <g className="hill__marks">
            <path d="M60 46 Q130 34 210 46 Q130 52 60 46 Z M640 70 Q740 54 850 70 Q740 78 640 70 Z M1080 40 Q1150 30 1230 40 Q1150 46 1080 40 Z" />
            <path d="M250 150 Q380 130 520 150 Q380 160 250 150 Z M900 170 Q1050 148 1210 170 Q1050 182 900 170 Z" />
          </g>
        </g>
      ))}
    </svg>
  )
}

// Full screen, first visit only: covers the page until /resorts arrives. The snowman
// rides down a hill and does a trick every few seconds; a moment later he's on the map
// asking about location. The first frame already looks finished, because the data often
// arrives in a fraction of a second.
export function LoadingScreen() {
  const [slow, setSlow] = useState(false)
  const trick = useDesignOption('trick')

  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_AFTER_MS)
    return () => clearTimeout(timer)
  }, [])

  return (
    <div className="loading-screen">
      <div className={`ride ride--${trick}`} key={trick} aria-hidden="true">
        <svg
          className="ride__stars"
          viewBox="0 0 760 330"
          preserveAspectRatio="xMidYMin slice"
          dangerouslySetInnerHTML={{ __html: STAR_FIELD }}
        />
        <Aurora className="ride__aurora" />
        {RIDGES.map((ridge) => (
          <Ridge key={ridge.name} {...ridge} />
        ))}
        {/* Behind the hill: on white snow, by day, flakes would look like specks */}
        <SnowCanvas count={70} />
        <div className="hill">
          <Hill />
          <div className="rider">
            <span className="rider__shadow" />
            <span className="rider__spray">
              <i />
              <i />
              <i />
              <i />
              <i />
            </span>
            <div className="rider__jump">
              <div className="rider__spin">
                <Snowman riding />
              </div>
            </div>
          </div>
        </div>
      </div>
      <p className="loading-brand">
        <img src="/logo.svg" alt="" width="46" height="58" />
        <span className="wordmark">snowbelt</span>
      </p>
      <p className="loading-message" role="status" aria-live="polite">
        {slow
          ? 'Still loading. Waking up the snow server can take a few seconds.'
          : 'Loading…'}
      </p>
    </div>
  )
}

// In place of live numbers that are still on their way: pale bars shaped like the rows
// that will replace them
export function LoadingRows({ rows = 4 }) {
  return (
    <div className="loading-rows" role="status">
      <span className="visually-hidden">Loading</span>
      {Array.from({ length: rows }, (_, i) => (
        <span key={i} className="loading-rows__row" aria-hidden="true">
          <span />
          <span />
        </span>
      ))}
    </div>
  )
}
