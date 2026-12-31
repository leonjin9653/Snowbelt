// The snowman's jump on the loading screen, worked out as a little physics scene and
// written out as CSS keyframes. Every piece of him has its own path, so each can have its
// own weight: the board slaps down, the body thumps onto it, his arms catch his head, and
// the hat flutters down last. The browser plays the result like any other CSS animation,
// so Reduce Motion and hidden tabs work as usual (loading.css).
//
// Times are seconds into the loop. Lengths are units of the drawing (Snowman.jsx: he is
// 80 x 100, and y grows downwards), except the hill, which is in px.

export const LOOP = 4.8
export const RAMP = { start: 270, lip: 490, height: 46 }

const CROUCH = 0.6
const LAUNCH = 1.1
const FLIP_ENDS = 1.98
const HEAD_CAUGHT = 2.9
const HEAD_ON = 3.16
const HAT_LANDS = 3.72
const HAT_FIXED = 4.22

// The drawing's box while he rides: x, y, width, height, with room for every piece at its
// furthest. iPhones cut off whatever flies outside it.
export const FLIGHT_BOX = [-90, -120, 260, 240]

const HEIGHT = 63 // how high the middle of him flies
const MIDDLE = 60 // the point he flips around

// `home`: the middle of the piece in the drawing. `lag`: how far behind it trails in the
// flip, so he whips round like a rope, not a plank. `reach`: how far it flies out.
// `turns`: extra turns of its own. `falls`, `lands`: heavy pieces go first.
const PIECES = {
  board: { home: 93, lag: 0, reach: 20, turns: -1, falls: 2.1, lands: 2.46 },
  body: { home: 70, lag: 0.03, reach: 3, turns: 0, falls: 2.16, lands: 2.6 },
  head: { home: 36, lag: 0.08, reach: 21, turns: 0, falls: 2.3, lands: HEAD_CAUGHT },
  hat: { home: 16, lag: 0.14, reach: 27, turns: -1, falls: 2.36, lands: HAT_LANDS },
}

const clamp = (x) => Math.min(1, Math.max(0, x))
const progress = (t, from, to) => clamp((t - from) / (to - from))
const smooth = (x) => x * x * (3 - 2 * x)
const between = (t, from, to) => smooth(progress(t, from, to))
// Up and back down again, for a pose he holds from `a` to `b`
const hold = (t, a, b, ease = 0.12) => between(t, a - ease, a) * (1 - between(t, b, b + ease))
// A bump that wobbles and dies away
const wobble = (t, at, size) => (t < at ? 0 : size * Math.exp(-8 * (t - at)) * Math.cos(20 * (t - at)))

// ---------- The hill ----------
// It slows down while he hangs in the air, which reads as slow motion
const SPEED = RAMP.lip / LAUNCH
const slowdown = (t) => 1 - 0.62 * between(t, 1.4, 1.75) * (1 - between(t, 2.1, 2.45))
function hillAt(t) {
  const step = 0.01
  let x = 0
  for (let s = 0; s < t - 1e-9; s += step) x += SPEED * slowdown(s + step / 2) * Math.min(step, t - s)
  return x
}
export const RUN = Math.round(hillAt(LOOP)) // px of hill per loop: one ramp each
// Where on the hill the board comes down: his track starts again there
export const LANDING = Math.round(hillAt(2.46))
const rampHeight = (x) => RAMP.height * progress(x, RAMP.start, RAMP.lip) ** 2

// ---------- The pieces ----------
const flipAngle = (t) => -360 * (1 - (1 - progress(t, LAUNCH + 0.04, FLIP_ENDS)) ** 1.7)

function inTheAir(name, t) {
  const { home, lag, reach, turns } = PIECES[name]
  const angle = flipAngle(t - lag)
  const apart = 1 - (1 - progress(t, LAUNCH + 0.14, 1.95)) ** 2
  const drift = 1 + 0.16 * progress(t, 1.8, 2.5) // never quite still at the top
  const out = home - MIDDLE + Math.sign(home - MIDDLE) * reach * apart * drift
  const rad = (angle * Math.PI) / 180
  const up = HEIGHT * (1 - (1 - progress(t, LAUNCH, 2)) ** 2.3)
  return {
    x: -Math.sin(rad) * out,
    y: MIDDLE - home + Math.cos(rad) * out - up,
    turn: angle + turns * 360 * between(t, LAUNCH + 0.12, 2.12),
  }
}

export function pieceAt(name, t) {
  const { falls, lands, turns } = PIECES[name]
  if (t < LAUNCH) {
    // Down into the crouch, then a spring up off the lip
    const down = between(t, CROUCH, 0.95) * (1 - between(t, 1.0, LAUNCH))
    const glide = Math.sin((t / LAUNCH) * Math.PI * 2) * (1 - between(t, CROUCH, 0.95))
    const dip = { board: 0, body: 4, head: 11, hat: 12 }[name]
    const sway = { board: 0, body: 0.4, head: 1.2, hat: 1.6 }[name]
    return { x: sway * glide - dip * 0.25 * down, y: dip * down, turn: sway * glide * 1.5 }
  }
  if (t < falls) return inTheAir(name, t)

  const top = inTheAir(name, falls)
  const home = 360 * (turns - 1) // whole turns, so the same as none
  const u = progress(t, falls, lands)

  if (name === 'hat') {
    // Light, so it swings down like a leaf, a little behind him, and drops over his eyes
    const swing = Math.sin(u * Math.PI * 3) * (1 - u) ** 0.6
    const fixed = between(t, HAT_FIXED - 0.16, HAT_FIXED)
    const hop = Math.sin(Math.PI * progress(t, HAT_FIXED - 0.16, HAT_FIXED + 0.1)) * 9
    return {
      x: top.x * (1 - u) - 17 * swing,
      y: top.y + (14 - top.y) * u ** 1.25 - Math.abs(swing) * 5 - 14 * fixed - hop,
      turn: home + (top.turn - home) * (1 - between(t, falls, falls + 0.3)) - 30 * swing + 7 * Math.sin(Math.PI * fixed),
    }
  }

  const fallen = u ** 2
  const piece = {
    x: top.x * (1 - between(t, falls, lands)),
    y: top.y * (1 - fallen),
    turn: home + (top.turn - home) * (1 - between(t, falls, lands)),
  }
  if (name === 'board') piece.y -= 7 * Math.sin(Math.PI * progress(t, 2.46, 2.6))
  if (name === 'body') {
    piece.y += wobble(t, lands, 3) + wobble(t, HEAD_CAUGHT, 2)
    // Leans under the falling head, then under the hat
    piece.turn += 5 * hold(t, 2.72, 2.84) - 4 * hold(t, 3.3, 3.45, 0.15)
  }
  if (name === 'head') {
    // Caught just above his neck, wobbles in his hands, then pressed on
    const held = 1 - between(t, HEAD_CAUGHT + 0.1, HEAD_ON)
    piece.y = top.y + (-9 - top.y) * fallen + 9 * (1 - held) + wobble(t, HEAD_CAUGHT, 4) + wobble(t, HEAD_ON, 2) + wobble(t, HAT_LANDS, 2)
    piece.x += 2.5 * Math.sin((t - HEAD_CAUGHT) * 26) * held * progress(t, HEAD_CAUGHT, HEAD_CAUGHT + 0.05)
    piece.turn += -10 * hold(t, 3.32, 3.55, 0.14) // tips back to look for the hat
  }
  return piece
}

const squashAt = {
  board: () => 0,
  body: (t) =>
    0.13 * between(t, CROUCH, 0.95) * (1 - between(t, 1.0, LAUNCH)) -
    0.12 * hold(t, 1.12, 1.18, 0.08) + wobble(t, 2.6, 0.24) + wobble(t, HEAD_CAUGHT, 0.1),
  head: (t) => wobble(t, HEAD_CAUGHT, 0.12) + wobble(t, HEAD_ON, 0.08) + wobble(t, HAT_LANDS, 0.07),
  hat: (t) => wobble(t, HAT_LANDS, 0.16),
}

// ---------- Writing it out ----------
const round = (x) => Math.round(x * 100) / 100
const move = ([x, y, turn, wide, tall]) => `translate(${x}px, ${y}px) rotate(${turn}deg) scale(${wide}, ${tall})`

const pieceTrack = (name) => ({
  at: (t) => {
    const { x, y, turn } = pieceAt(name, t)
    const squash = squashAt[name](t)
    return [x, y, turn, 1 + squash * 0.8, 1 - squash]
  },
  css: (v) => `transform: ${move(v)}`,
})
const turnTrack = (at) => ({ at: (t) => [at(t)], css: ([a]) => `transform: rotate(${a}deg)` })
const fadeTrack = (at) => ({ at: (t) => [at(t)], css: ([a]) => `opacity: ${a}` })

const gap = (below, above, t) => {
  const a = pieceAt(below, t)
  const b = pieceAt(above, t)
  return Math.hypot(a.x - b.x, a.y - b.y)
}
const scared = (t) => hold(t, 1.75, 2.8, 0.15)
const flail = (t) => Math.sin(t * 24) * hold(t, 1.75, 2.45, 0.2)
const catching = (t) => hold(t, 2.68, 3.12, 0.16)

const TRACKS = {
  hill: { at: (t) => [t >= LOOP ? RUN : hillAt(t)], css: ([x]) => `transform: translateX(${-x}px)` },
  // Follows the ramp up, and lets go of it in the air
  ramp: {
    at: (t) => {
      const x = Math.min(hillAt(t), RAMP.lip)
      const letGo = 1 - between(t, LAUNCH, 1.6)
      const slope = Math.atan((rampHeight(x + 1) - rampHeight(x - 40)) / 41) * (180 / Math.PI)
      return [-rampHeight(x) * letGo, -slope * letGo]
    },
    css: ([y, turn]) => `transform: translateY(${y}px) rotate(${turn}deg)`,
  },
  board: pieceTrack('board'),
  body: pieceTrack('body'),
  head: pieceTrack('head'),
  hat: pieceTrack('hat'),
  // The light on a snowball turns back as far as the ball turns, so it stays put
  'light-body': turnTrack((t) => -pieceAt('body', t).turn),
  'light-head': turnTrack((t) => -pieceAt('head', t).turn),
  // The shade a piece throws on the one below, gone once they part
  'shade-neck': fadeTrack((t) => 1 - clamp(gap('body', 'head', t) / 5)),
  'shade-hat': fadeTrack((t) => 1 - clamp(gap('head', 'hat', t) / 4)),
  'arm-left': turnTrack((t) => -22 * hold(t, 0.8, 1.0, 0.2) + 40 * hold(t, 1.25, 1.6) + 34 * flail(t) + 62 * catching(t)),
  // Ends by pushing the hat up off his eyes
  'arm-right': turnTrack((t) => 24 * hold(t, 0.8, 1.0, 0.2) - 36 * hold(t, 1.25, 1.6) + 34 * flail(t + 0.07) - 44 * catching(t) - 46 * hold(t, 4.06, 4.22, 0.12)),
  // Looks down for his body, up for his hat
  eyes: {
    at: (t) => [
      1.5 * scared(t) * between(t, 1.8, 1.95) - 2.4 * hold(t, 3.3, 3.6),
      1 + 0.55 * scared(t),
    ],
    css: ([y, size]) => `transform: translateY(${y}px) scale(${size})`,
  },
  oh: fadeTrack((t) => scared(t)),
  smile: fadeTrack((t) => 1 - scared(t)),
  shadow: {
    at: (t) => {
      const up = clamp(-pieceAt(t < 2.3 ? 'body' : 'board', t).y / HEIGHT)
      return [-rampHeight(hillAt(Math.min(t, LAUNCH))) * (1 - between(t, LAUNCH, 1.25)), 1 - 0.5 * up, 0.5 - 0.32 * up]
    },
    css: ([y, size, dark]) => `transform: translateY(${y}px) scale(${size}); opacity: ${dark}`,
  },
  spray: fadeTrack((t) => (t < LAUNCH ? 1 : between(t, 2.46, 2.52))),
}

// Snow thrown out in a burst, then pulled down again. `spread` is in px.
const burst = (at, lasts, dx, dy, drop) => ({
  at: (t) => {
    const u = progress(t, at, at + lasts)
    const out = 1 - (1 - u) ** 2
    return [dx * out, dy * out + drop * u * u, 0.5 + 0.7 * out, Math.min(1, u * 8) * (1 - u ** 2)]
  },
  css: ([x, y, size, seen]) => `transform: translate(${x}px, ${y}px) scale(${size}); opacity: ${seen}`,
})

// Three bursts: he flies apart, the board slaps down, the body thumps onto it. Each mixes
// big soft clouds of powder with small hard crumbs. Every one costs a phone some speed,
// so there are only as many as it takes to look full.
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
export const PUFFS = [
  ...upTo(8).map((i) => {
    const a = i * 2.4 // the golden angle, so they never line up
    const far = 56 + ((i * 37) % 60)
    const soft = i % 3 === 0
    return { place: 'air', soft, size: soft ? 34 + i : 4 + (i % 4) * 2, track: burst(1.34 + (i % 4) * 0.03, 0.85, Math.cos(a) * far, Math.sin(a) * far, soft ? 10 : 70) }
  }),
  ...[-1, 1].flatMap((side) =>
    upTo(5).map((i) => {
      const soft = i % 3 === 0
      return {
        place: 'snow',
        soft,
        size: soft ? 50 + i * 5 : 5 + (i % 3) * 3,
        track: burst(i % 2 ? 2.6 : 2.46, soft ? 0.75 : 0.6, side * (soft ? 46 + i * 14 : 40 + i * 20), soft ? -16 : -(66 - ((i * 23) % 44)), soft ? 4 : 60),
      }
    }),
  ),
]

// Samples a track 60 times a second and keeps only the moments a straight line would miss
function keyframes(name, { at, css }) {
  const count = Math.round(LOOP * 60)
  const points = Array.from({ length: count + 1 }, (_, i) => at((i / count) * LOOP))
  const range = points[0].map((_, k) => Math.max(...points.map((p) => p[k])) - Math.min(...points.map((p) => p[k])))
  const fits = (a, b) => {
    for (let i = a + 1; i < b; i++) {
      const u = (i - a) / (b - a)
      if (points[i].some((v, k) => Math.abs(points[a][k] + (points[b][k] - points[a][k]) * u - v) > range[k] * 0.004)) return false
    }
    return true
  }
  const kept = [0]
  for (let i = 1; i <= count; i++) if (i === count || !fits(kept.at(-1), i + 1)) kept.push(i)
  const steps = kept.map((i) => `${round((i / count) * 100)}% { ${css(points[i].map(round))} }`)
  return `@keyframes ride-${name} { ${steps.join(' ')} }`
}

export const rideStyles = () =>
  [
    `.ride { --loop: ${LOOP}s; }`,
    ...Object.entries(TRACKS).map(([name, track]) => keyframes(name, track)),
    ...PUFFS.map(({ track }, i) => keyframes(`puff-${i}`, track)),
  ].join('\n')
