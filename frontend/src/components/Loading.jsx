import { useEffect, useState } from 'react'
import skyArt from '../assets/sky-header.svg?raw'
import { LANDING, PUFFS, RAMP, RUN, rideStyles } from '../lib/rideMotion.js'
import { Aurora } from './Aurora.jsx'
import { SnowCanvas } from './SnowCanvas.jsx'
import { SnowmanRider } from './SnowmanRider.jsx'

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

const COPIES = [0, 1, 2, 3]
const RIDE_STYLES = rideStyles()
const { start, lip, height } = RAMP
// A parabola from flat snow up to the lip, the same curve he follows in rideMotion.js
const GROUND = `M-1 600 V0 H${start} Q${(start + lip) / 2} 0 ${lip} ${-height} C${lip + 14} ${-height + 6} ${lip + 24} 0 ${lip + 70} 0 H${RUN + 1} V600 Z`
const RAMP_FACE = `M${start + 40} 3 Q${(start + lip) / 2 + 30} 0 ${lip - 1} ${-height + 3} C${lip + 13} ${-height + 9} ${lip + 22} 2 ${lip + 60} 4 C${lip + 10} 30 ${start + 120} 26 ${start + 40} 3 Z`
// The groove his board leaves: from where he lands to the next lip
const TRACK = `M${LANDING - 70} 6 H${RUN + start} Q${RUN + (start + lip) / 2} 6 ${RUN + lip - 5} ${-height + 8}`

// [x, height] of the pines along the hill, in small groups
const PINES = [[196, 58], [226, 40], [700, 46], [936, 84], [972, 62], [1004, 38], [1330, 52], [1452, 74], [1490, 96], [1530, 56]]
// Rolling drifts down the slope, each a crest that fades out below it. [depth, swell,
// waves per loop, height]. Whole
// waves, so the loop joins, and one path over all the copies, so no seam shows between them.
const DRIFTS = [[46, 7, 2, 70], [112, 12, 3, 110], [206, 15, 2, 130], [318, 18, 3, 150]].map(([y, swell, waves, h], n) => {
  const crest = Array.from({ length: 60 * COPIES.length + 1 }, (_, i) => {
    const a = (i / 60) * Math.PI * 2
    return `${((i / 60) * RUN).toFixed(1)} ${(y + swell * (Math.sin(a * waves + n * 2) + 0.6 * Math.sin(a + n))).toFixed(1)}`
  })
  return `M${crest.join(' L')} V${y + h} H0 Z`
})
const GLINTS = Array.from({ length: 46 }, (_, i) => [(i * 733) % RUN, 14 + ((i * 97) % 300), 0.8 + (i % 3) * 0.5])

// A pine 100 high with its foot at 0,0: four tiers of boughs, snow lying on each
const TIERS = [[-34, 34, 27], [-54, 28, 25], [-74, 21, 21], [-90, 13, 14]]
function Pine({ x, size }) {
  return (
    <g transform={`translate(${x} 5) scale(${size / 100})`}>
      <rect className="pine__trunk" x="-3" y="-14" width="6" height="16" />
      {TIERS.map(([y, w, h]) => (
        <g key={y}>
          <path className="pine__bough" d={`M0 ${y - h} Q${w * 0.3} ${y - 2} ${w} ${y + 22} Q${w * 0.72} ${y + 20} ${w * 0.55} ${y + 25} Q${w * 0.3} ${y + 20} 0 ${y + 26} Q${-w * 0.3} ${y + 20} ${-w * 0.55} ${y + 25} Q${-w * 0.72} ${y + 20} ${-w} ${y + 22} Q${-w * 0.3} ${y - 2} 0 ${y - h} Z`} />
          <path className="pine__snow" d={`M0 ${y - h} Q${w * 0.3} ${y - 2} ${w} ${y + 22} Q${w * 0.66} ${y + 12} ${w * 0.5} ${y + 14} Q${w * 0.3} ${y + 2} ${w * 0.1} ${y + 6} Q${-w * 0.16} ${y - 4} 0 ${y - h} Z`} />
        </g>
      ))}
    </g>
  )
}

const hillBox = { viewBox: `0 -100 ${RUN * 4} 700`, width: RUN * 4, height: 700 }

// The hill he rides, with one ramp per loop
function Hill() {
  return (
    <svg className="hill__snow" style={{ left: -2 * RUN }} {...hillBox}>
      <defs>
        <linearGradient id="hill-ground" gradientUnits="userSpaceOnUse" x1="0" y1="-40" x2="0" y2="420">
          <stop offset="0" stopColor="var(--slope-lit)" />
          <stop offset="0.3" stopColor="var(--slope)" />
          <stop offset="1" stopColor="var(--slope-deep)" />
        </linearGradient>
        <linearGradient id="hill-drift" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--slope-shade)" stopOpacity="0.5" />
          <stop offset="1" stopColor="var(--slope-shade)" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="hill-ramp" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="var(--slope-shade)" stopOpacity="0" />
          <stop offset="0.75" stopColor="var(--slope-shade)" stopOpacity="0.75" />
          <stop offset="1" stopColor="var(--slope-shade)" stopOpacity="0.15" />
        </linearGradient>
      </defs>
      {COPIES.map((i) => (
        <g key={i} transform={`translate(${i * RUN} 0)`}>
          {PINES.map(([x, size]) => (
            <Pine key={x} x={x} size={size} />
          ))}
          <path fill="url(#hill-ground)" d={GROUND} />
        </g>
      ))}
      {DRIFTS.map((d) => (
        <path key={d} fill="url(#hill-drift)" d={d} />
      ))}
      {COPIES.map((i) => (
        <g key={i} transform={`translate(${i * RUN} 0)`}>
          <path fill="url(#hill-ramp)" d={RAMP_FACE} />
          {GLINTS.map(([x, y, r]) => (
            <circle key={x} className="hill__glint" cx={x} cy={y} r={r} />
          ))}
        </g>
      ))}
    </svg>
  )
}

// Cut off at the board, so the groove is only ever behind him
function Track() {
  return (
    <div className="hill__track" style={{ left: -2 * RUN, width: `calc(${2 * RUN}px - var(--size) * 0.42)` }}>
      <svg className="hill__snow" style={{ left: 0 }} {...hillBox}>
        {COPIES.map((i) => (
          <g key={i} transform={`translate(${(i - 1) * RUN} 0)`}>
            <path className="hill__groove" d={TRACK} />
            <path className="hill__groove-edge" d={TRACK} transform="translate(0 3)" />
          </g>
        ))}
      </svg>
    </div>
  )
}

// Powder off the tail: a few big soft clouds, and small crumbs thrown further
const SPRAY = Array.from({ length: 8 }, (_, i) => {
  const soft = i % 2 === 0
  return {
    soft,
    width: soft ? 28 + i * 3 : 3 + (i % 5),
    height: soft ? 28 + i * 3 : 3 + (i % 5),
    animationDelay: `${(-i * 0.7) / 8}s`,
    '--back': `${-(soft ? 60 : 50) - ((i * 31) % 60)}px`,
    '--up': `${-(soft ? 8 : 16) - ((i * 17) % (soft ? 18 : 40))}px`,
  }
})

function Puffs({ place }) {
  return PUFFS.map((puff, i) => puff.place === place && (
    <i
      key={i}
      className={`powder rider__puff rider__puff--${place}${puff.soft ? ' powder--soft' : ''}`}
      style={{ width: puff.size, height: puff.size, marginLeft: -puff.size / 2, animationName: `ride-puff-${i}` }}
    />
  ))
}

// Full screen, first visit only: covers the page until /resorts arrives. The snowman
// rides down a hill and backflips off a ramp; he flies apart, and lands piece by piece. A
// moment later he's on the map, asking about location. The first frame already looks
// finished, because the data often arrives in a fraction of a second.
export function LoadingScreen() {
  const [slow, setSlow] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_AFTER_MS)
    return () => clearTimeout(timer)
  }, [])

  return (
    <div className="loading-screen">
      <style>{RIDE_STYLES}</style>
      <div className="ride" aria-hidden="true">
        <svg
          className="ride__stars"
          viewBox="0 0 760 330"
          preserveAspectRatio="xMidYMin slice"
          dangerouslySetInnerHTML={{ __html: STAR_FIELD }}
        />
        <Aurora className="ride__aurora" />
        <span className="ride__sun" />
        <span className="ride__moon" />
        {RIDGES.map((ridge) => (
          <Ridge key={ridge.name} {...ridge} />
        ))}
        {/* Behind the hill: on white snow, by day, flakes would look like specks */}
        <SnowCanvas count={70} />
        <div className="hill">
          <Hill />
          <Track />
          <div className="rider">
            <span className="rider__shadow" />
            <span className="rider__spray">
              {SPRAY.map(({ soft, ...style }, i) => (
                <i key={i} className={soft ? 'powder powder--soft' : 'powder'} style={style} />
              ))}
            </span>
            <Puffs place="air" />
            <div className="rider__jump">
              <SnowmanRider />
            </div>
            <Puffs place="snow" />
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
