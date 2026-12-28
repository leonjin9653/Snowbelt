// The snow that comes with the first-load fog: flakes blow in from both sides, get
// caught in two eddies turning opposite ways, then are carried up and out as the fog
// lifts. A simple wind field; each flake has a little weight, so it overshoots and
// curls instead of following the wind exactly.
import { crystalSprite } from './snowEngine.js'

const TAU = Math.PI * 2

// Two eddies, left of centre turning one way, right of centre the other
export function eddies(width, height) {
  return [
    { x: width * 0.34, y: height * 0.5, turn: 1 },
    { x: width * 0.66, y: height * 0.44, turn: -1 },
  ]
}

// The wind at (x, y), t seconds in: around the nearer eddy and slowly into it, then
// after `lift` seconds out from it and upwards. Returns [vx, vy] in px per second.
export function swirlWind(x, y, t, { width, height, lift }) {
  const [a, b] = eddies(width, height)
  const c = Math.hypot(x - a.x, y - a.y) < Math.hypot(x - b.x, y - b.y) ? a : b
  const dx = x - c.x
  const dy = y - c.y
  const r = Math.hypot(dx, dy) || 1
  const spin = 420 * (r / (r + 90)) // still near the middle, strongest further out
  const lifting = t > lift
  const radial = lifting ? 140 : -150 // into the eddy, then flung out
  let vx = (-dy / r) * spin * c.turn + (dx / r) * radial
  let vy = (dx / r) * spin * c.turn + (dy / r) * radial
  if (lifting) vy -= 300 * Math.min(1, (t - lift) * 2) // carried up with the fog
  return [vx, vy]
}

function makeFlakes(count, width, height, random = Math.random) {
  return Array.from({ length: count }, (_, i) => {
    const side = i % 2 ? 1 : -1 // half from each side
    const depth = random() ** 1.5
    return {
      x: side < 0 ? -20 - random() * 160 : width + 20 + random() * 160,
      y: random() * height,
      vx: -side * (520 + random() * 520),
      vy: (random() - 0.5) * 160,
      delay: random() * 0.45,
      depth,
      size: 1.3 + depth * depth * 5.5,
      angle: random() * TAU,
      spin: (random() - 0.5) * 6,
      weight: 1.2 + random() * 1.4, // how quickly it gives in to the wind
      variant: Math.floor(random() * 3),
    }
  })
}

// Plays the swirl on a full-screen canvas. Starts after `delay` seconds and lasts
// `length` seconds. Returns a function that stops it early.
export function playSwirl(canvas, width, height, { delay = 0, length = 2, shade = 'rgba(80,96,160,0.6)' } = {}) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {}
  const ratio = Math.min(2, window.devicePixelRatio || 1)
  canvas.width = width * ratio
  canvas.height = height * ratio
  canvas.style.width = `${width}px`
  canvas.style.height = `${height}px`
  const g = canvas.getContext('2d')
  g.setTransform(ratio, 0, 0, ratio, 0, 0)
  g.lineCap = 'round'
  const crystals = [0, 1, 2].map((v) => crystalSprite(v, shade))
  const count = Math.round(Math.min(520, (width * height) / 2200))
  const flakes = makeFlakes(count, width, height)
  const field = { width, height, lift: length * 0.5 }
  let frame
  let start
  let last

  const step = (now) => {
    start ??= now
    const dt = last == null ? 0 : Math.min(0.05, (now - last) / 1000)
    last = now
    const t = (now - start) / 1000 - delay
    g.clearRect(0, 0, width, height)
    if (t > length) return
    const fade = t < 0 ? 0 : Math.min(1, (length - t) / (length * 0.3))
    for (const f of flakes) {
      if (t < f.delay) continue
      const [wx, wy] = swirlWind(f.x, f.y, t, field)
      const pull = Math.min(1, dt * f.weight)
      f.vx += (wx - f.vx) * pull
      f.vy += (wy - f.vy) * pull
      f.x += f.vx * dt
      f.y += f.vy * dt
      f.angle += f.spin * dt
      const appear = Math.min(1, (t - f.delay) / 0.15)
      g.globalAlpha = fade * appear * (0.5 + 0.5 * f.depth)
      if (f.depth > 0.6) {
        const s = f.size * 2.4
        g.save()
        g.translate(f.x, f.y)
        g.rotate(f.angle)
        g.drawImage(crystals[f.variant], -s / 2, -s / 2, s, s)
        g.restore()
      } else {
        // far flakes move fast across the eye: short streaks along their path
        g.strokeStyle = '#fff'
        g.lineWidth = f.size
        g.beginPath()
        g.moveTo(f.x - f.vx * 0.014, f.y - f.vy * 0.014)
        g.lineTo(f.x, f.y)
        g.stroke()
      }
    }
    g.globalAlpha = 1
    frame = requestAnimationFrame(step)
  }
  frame = requestAnimationFrame(step)
  return () => {
    cancelAnimationFrame(frame)
    g.clearRect(0, 0, width, height)
  }
}
