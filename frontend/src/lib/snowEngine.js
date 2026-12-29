// Falling snow drawn on a canvas: flakes at different depths that sway, drift with a
// slow wind, spin and tumble. Near flakes are six-armed crystals, far ones soft dots.
// Used over the map (with extra snow around resorts where it's snowing now) and on
// the loading screen. One loop per canvas, sprites drawn once and reused.

const TAU = Math.PI * 2
const CRYSTAL_FROM = 0.55 // flakes nearer than this depth are drawn as crystals
const MAX_STEP = 0.05 // s; after a hidden tab or a slow frame, don't jump

// ---------- Pure maths (tested in snowEngine.test.js) ----------

// A seeded random number generator, so tests (and patches) are repeatable
export function randomFrom(seed) {
  let s = seed >>> 0 || 1
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 2 ** 32
  }
}

// One flake. depth 0 is far (small, slow, faint), 1 is near.
export function makeFlake(random, width, height) {
  const depth = random() ** 1.6 // mostly far flakes, a few near ones
  return {
    x: random() * width,
    y: random() * height,
    depth,
    size: 1.2 + depth * depth * 6.5,
    fall: 18 + depth * 62, // px per second
    swayAmp: 6 + random() * 22,
    swayRate: 0.6 + random() * 1.1,
    phase: random() * TAU,
    angle: random() * TAU,
    spin: (random() - 0.5) * 1.6,
    tumbleRate: 0.4 + random() * 1.2,
    variant: Math.floor(random() * 3),
    crystal: depth > CRYSTAL_FROM,
  }
}

// The wind at time t (s): a slow sway left and right with the odd gust
export function windAt(t) {
  return 10 * Math.sin(t * 0.13) + 6 * Math.sin(t * 0.37 + 1.7) + 9 * Math.max(0, Math.sin(t * 0.09 - 0.5)) ** 6
}

// Moves a flake forward by dt seconds. Near flakes feel the wind more.
export function stepFlake(f, dt, t, wind) {
  f.y += f.fall * dt
  f.x += (wind * (0.4 + f.depth) + Math.cos(t * f.swayRate + f.phase) * f.swayAmp * f.swayRate) * dt
  f.angle += f.spin * dt
  return f
}

// Puts a flake that left the area back in at the top (or the other side)
export function wrapFlake(f, random, width, height) {
  const edge = f.size * 2 + 4
  if (f.y > height + edge) {
    f.y = -edge
    f.x = random() * width
  }
  if (f.x > width + edge) f.x = -edge
  else if (f.x < -edge) f.x = width + edge
  return f
}

// A flake in the snow around a resort: nearer (bigger, more crystals) and faster than
// the gentle snow over the whole map, so the patch stands out from it
export function patchFlake(random, box) {
  const f = makeFlake(random, box, box)
  f.depth = 0.35 + 0.65 * f.depth
  f.size = 1.2 + f.depth * f.depth * 6.5
  f.fall = (18 + f.depth * 62) * 1.5
  f.crystal = f.depth > CRYSTAL_FROM
  return f
}

// How far from the centre a patch stays at full strength, as a share of its radius
export const PATCH_SOLID = 0.6

// How visible a flake is at distance d from a patch's centre: full out to PATCH_SOLID
// of the radius, then fading smoothly to nothing at the edge, so it's never a hard circle
export function patchFade(d, radius) {
  const u = Math.min(1, Math.max(0, (d / radius - PATCH_SOLID) / (1 - PATCH_SOLID)))
  const v = 1 - u
  return v * v * (3 - 2 * v) // smoothstep: no hard edge
}

// ---------- Sprites ----------

export function crystalSprite(variant, shade) {
  const size = 48
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')
  g.translate(size / 2, size / 2)
  g.lineCap = 'round'
  g.lineJoin = 'round'
  const arm = size * 0.4
  const branches = [
    [[0.45, 0.32], [0.72, 0.2]], // two pairs of short branches (fern-like)
    [[0.35, 0.42], [0.62, 0.3], [0.85, 0.14]], // three pairs, longer near the centre
    [[0.55, 0.36]], // one pair, plus a plate in the middle
  ][variant]
  // Drawn twice: a wider pass in the edge colour, then white on top, so a white flake
  // still shows on the pale day map
  for (const [colour, extra] of [[shade, 2.2], ['#fff', 0]]) {
    g.strokeStyle = colour
    for (let i = 0; i < 6; i++) {
      g.save()
      g.rotate((i * TAU) / 6)
      g.lineWidth = 2.6 + extra
      g.beginPath()
      g.moveTo(0, 0)
      g.lineTo(0, -arm)
      g.stroke()
      g.lineWidth = 1.8 + extra
      for (const [at, length] of branches) {
        const y = -arm * at
        const l = arm * length
        g.beginPath()
        g.moveTo(-l * 0.8, y - l * 0.6)
        g.lineTo(0, y)
        g.lineTo(l * 0.8, y - l * 0.6)
        g.stroke()
      }
      g.restore()
    }
  }
  if (variant === 2) {
    g.fillStyle = '#fff'
    g.beginPath()
    for (let i = 0; i < 6; i++) g.lineTo(Math.sin((i * TAU) / 6) * 6, -Math.cos((i * TAU) / 6) * 6)
    g.fill()
  }
  return c
}

export function dotSprite(shade) {
  const size = 16
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')
  const r = size / 2
  const grad = g.createRadialGradient(r, r, 0, r, r, r)
  grad.addColorStop(0, '#fff')
  grad.addColorStop(0.42, '#fff')
  grad.addColorStop(0.55, shade)
  grad.addColorStop(0.8, 'rgba(255,255,255,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, size, size)
  return c
}

// ---------- The field ----------

// options.shade: a soft edge colour so white flakes show on a pale map
// options.haze: a misty glow behind each patch, so snow around a resort reads at a glance
// options.rim: a slightly stronger colour near the glow's edge, so the patch reads as an area
// options.getPatches: () => [{ key, x, y, radius, count }] in CSS px, read every frame
export class SnowField {
  constructor(canvas, { shade = 'rgba(80,96,160,0.55)', haze = null, rim = null, getPatches = () => [] } = {}) {
    this.haze = haze
    this.rim = rim
    this.canvas = canvas
    this.g = canvas.getContext('2d')
    this.getPatches = getPatches
    this.random = randomFrom(Date.now())
    this.flakes = []
    this.patchFlakes = new Map() // patch key -> its own flakes, relative to its centre
    this.width = 0
    this.height = 0
    this.count = 0
    this.setShade(shade)
    this.frame = null
    this.last = null
    this.t = 0
  }

  setColours(shade, haze, rim) {
    this.haze = haze
    this.rim = rim
    this.setShade(shade)
  }

  setShade(shade) {
    this.crystals = [0, 1, 2].map((v) => crystalSprite(v, shade))
    this.dot = dotSprite(shade)
  }

  resize(width, height) {
    const ratio = Math.min(2, window.devicePixelRatio || 1)
    this.canvas.width = Math.round(width * ratio)
    this.canvas.height = Math.round(height * ratio)
    this.canvas.style.width = `${width}px`
    this.canvas.style.height = `${height}px`
    this.g.setTransform(ratio, 0, 0, ratio, 0, 0)
    // Keep each flake where it was, in proportion. From a 0 x 0 area (a parent that was
    // hidden or not laid out yet) there's no proportion to keep: scatter them afresh.
    // Without this, 0 / 0 turns every position into NaN and that snow never comes back.
    for (const f of this.flakes) {
      if (this.width > 0 && this.height > 0) {
        f.x = (f.x / this.width) * width
        f.y = (f.y / this.height) * height
      } else {
        f.x = this.random() * width
        f.y = this.random() * height
      }
    }
    this.width = width
    this.height = height
  }

  setCount(count) {
    this.count = count
    while (this.flakes.length < count) this.flakes.push(makeFlake(this.random, this.width, this.height))
    this.flakes.length = count
  }

  start() {
    if (this.frame) return
    const tick = (now) => {
      const dt = this.last == null ? 0 : Math.min(MAX_STEP, (now - this.last) / 1000)
      this.last = now
      this.t += dt
      this.draw(dt)
      this.frame = requestAnimationFrame(tick)
    }
    this.frame = requestAnimationFrame(tick)
  }

  stop() {
    cancelAnimationFrame(this.frame)
    this.frame = null
    this.last = null
    this.g.clearRect(0, 0, this.width, this.height)
  }

  drawFlake(f, x, y, opacity) {
    if (opacity <= 0.02) return
    const g = this.g
    g.globalAlpha = opacity * (0.45 + 0.55 * f.depth)
    if (f.crystal) {
      // tumbling: the flake turns in the air, so it looks narrower now and then
      const squash = 0.35 + 0.65 * Math.abs(Math.cos(this.t * f.tumbleRate + f.phase))
      const s = f.size * 2.4
      const cos = Math.cos(f.angle)
      const sin = Math.sin(f.angle)
      g.save()
      g.translate(x, y)
      g.transform(cos * squash, sin * squash, -sin, cos, 0, 0)
      g.drawImage(this.crystals[f.variant], -s / 2, -s / 2, s, s)
      g.restore()
    } else {
      const s = f.size * 2
      g.drawImage(this.dot, x - s / 2, y - s / 2, s, s)
    }
  }

  draw(dt) {
    const { g, width, height, t } = this
    g.clearRect(0, 0, width, height)
    const wind = windAt(t)

    for (const f of this.flakes) {
      wrapFlake(stepFlake(f, dt, t, wind), this.random, width, height)
      this.drawFlake(f, f.x, f.y, 1)
    }

    // Snow around resorts: each patch keeps its own flakes in a box around its centre
    const seen = new Set()
    for (const p of this.getPatches()) {
      seen.add(p.key)
      let flakes = this.patchFlakes.get(p.key)
      if (!flakes || flakes.length !== p.count) {
        const random = randomFrom(p.key.length * 7919 + p.count)
        flakes = Array.from({ length: p.count }, () => patchFlake(random, p.radius * 2))
        flakes.radius = p.radius
        this.patchFlakes.set(p.key, flakes)
      }
      if (flakes.radius !== p.radius) {
        // The map zoomed: spread the same flakes over the patch's new size
        const scale = p.radius / flakes.radius
        for (const f of flakes) {
          f.x *= scale
          f.y *= scale
        }
        flakes.radius = p.radius
      }
      if (this.haze) {
        const glow = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.radius)
        // A snow cloud: even across the middle, a little brighter towards its rim, then gone
        glow.addColorStop(0, this.haze)
        glow.addColorStop(0.55, this.haze)
        glow.addColorStop(0.78, this.rim ?? this.haze)
        glow.addColorStop(1, 'rgba(255,255,255,0)')
        g.globalAlpha = 1
        g.fillStyle = glow
        g.fillRect(p.x - p.radius, p.y - p.radius, p.radius * 2, p.radius * 2)
      }
      const box = p.radius * 2
      for (const f of flakes) {
        wrapFlake(stepFlake(f, dt, t, wind), this.random, box, box)
        const dx = f.x - p.radius
        const dy = f.y - p.radius
        this.drawFlake(f, p.x + dx, p.y + dy, patchFade(Math.hypot(dx, dy), p.radius))
      }
    }
    for (const key of this.patchFlakes.keys()) if (!seen.has(key)) this.patchFlakes.delete(key)
    g.globalAlpha = 1
  }
}
