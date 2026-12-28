// The sidebar change: the words frost white, crumble from left to right into
// snowflakes, and a squall blows through while the new content appears. 1.2 s.
// Plain browser code, no libraries. Approved by Leon on Dec 27, 2026.
//
// The caller needs two elements:
//   panel  - the sidebar or phone sheet. Needs `position: relative` (or absolute/fixed).
//   canvas - a sibling laid over the panel's top left corner, with `pointer-events: none`.
// Call playSnowTransition(panel, canvas, swap). `swap` changes the content, at 560 ms,
// while the misty sky hides the panel. With reduced motion, `swap` runs at once.

const SWAP_AT_MS = 560
const LENGTH_MS = 1200
const SPILL = 240 // how far flakes drift past the panel's right edge, in px
const SCALE = 2 // canvas pixels per CSS pixel
const ROW = 4 // height of one strip of the crumbling edge, in px

const random = (min, max) => min + Math.random() * (max - min)

let running = null // the transition in progress, so a second click can replace it

export function playSnowTransition(panel, canvas, swap) {
  running?.cancel()
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    swap()
    return
  }

  const width = panel.clientWidth
  const height = panel.clientHeight
  canvas.width = (width + SPILL) * SCALE
  canvas.height = height * SCALE
  canvas.style.width = `${width + SPILL}px`
  canvas.style.height = `${height}px`
  const g = canvas.getContext('2d')
  g.setTransform(SCALE, 0, 0, SCALE, 0, 0)

  const words = traceWords(panel, width, height)
  const flakes = makeSquall(height)

  // The misty sky that sits behind the flakes and hides the swap. Never plain white.
  const sky = document.createElement('div')
  sky.className = 'snow-sky'
  sky.setAttribute('aria-hidden', 'true')
  sky.style.top = `${panel.scrollTop}px`
  sky.style.height = `${height}px`
  panel.append(sky)
  sky.animate(
    [
      { opacity: 0 },
      { opacity: 1, offset: 0.11 },
      { opacity: 1, offset: 0.52 },
      { opacity: 0, offset: 0.88 },
      { opacity: 0 },
    ],
    { duration: LENGTH_MS, easing: 'ease-in-out', fill: 'both' },
  )

  let frame
  let start
  const timer = setTimeout(() => {
    panel.scrollTop = 0
    sky.style.top = '0px'
    swap()
  }, SWAP_AT_MS)
  const cleanUp = () => {
    cancelAnimationFrame(frame)
    clearTimeout(timer)
    sky.remove()
    g.clearRect(0, 0, width + SPILL, height)
    running = null
  }
  const step = (now) => {
    start ??= now
    const t = (now - start) / 1000
    g.clearRect(0, 0, width + SPILL, height)
    const flying = drawSquall(g, flakes, t, width)
    const crumbling = drawWords(g, words, t, width)
    if (flying || crumbling || t * 1000 < LENGTH_MS) frame = requestAnimationFrame(step)
    else cleanUp()
  }
  frame = requestAnimationFrame(step)
  running = { cancel: cleanUp }
}

// Just the gust of snow, across a whole canvas: the loading fog uses it. Starts after
// `delay` seconds and stops by itself once every flake has blown past. Returns a stop.
export function playSquall(canvas, width, height, delay = 0) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {}
  const ratio = Math.min(2, window.devicePixelRatio || 1)
  canvas.width = width * ratio
  canvas.height = height * ratio
  canvas.style.width = `${width}px`
  canvas.style.height = `${height}px`
  const g = canvas.getContext('2d')
  g.setTransform(ratio, 0, 0, ratio, 0, 0)
  const flakes = makeSquall(height)
  let frame
  let start
  const step = (now) => {
    start ??= now
    const t = (now - start) / 1000 - delay
    g.clearRect(0, 0, width, height)
    const alive = t < 0 || drawSquall(g, flakes, t, width - SPILL)
    if (alive) frame = requestAnimationFrame(step)
  }
  frame = requestAnimationFrame(step)
  return () => {
    cancelAnimationFrame(frame)
    g.clearRect(0, 0, width, height)
  }
}

// Copies the words on screen onto two hidden canvases, exactly where they sit: one in
// their own colour, one in white. Then picks a flake for every few pixels of lettering.
function traceWords(panel, width, height) {
  const box = panel.getBoundingClientRect()
  const zoom = box.width / panel.offsetWidth || 1
  const make = () => {
    const c = document.createElement('canvas')
    c.width = width * SCALE
    c.height = height * SCALE
    const g = c.getContext('2d', { willReadFrequently: true })
    g.setTransform(SCALE, 0, 0, SCALE, 0, 0)
    return [c, g]
  }
  const [own, ownG] = make()
  const [white, whiteG] = make()

  const walker = document.createTreeWalker(panel, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    const node = walker.currentNode
    const el = node.parentElement
    if (!node.data.trim() || el.closest('svg, .visually-hidden')) continue
    const style = getComputedStyle(el)
    if (style.visibility === 'hidden') continue
    // Only words you can see: rows scrolled out of view stay out of it
    const scroller = el.closest('[data-scroll]')?.getBoundingClientRect()
    for (const line of textLines(node)) {
      if (line.rect.bottom < box.top || line.rect.top > box.bottom) continue
      if (scroller && (line.rect.top < scroller.top - 2 || line.rect.top > scroller.bottom)) continue
      for (const [g, colour] of [[ownG, style.color], [whiteG, '#fff']]) {
        g.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
        if ('letterSpacing' in g) g.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing
        if ('fontKerning' in g) g.fontKerning = style.fontKerning
        g.fillStyle = colour
        const m = g.measureText('H')
        const up = m.fontBoundingBoxAscent
        const down = m.fontBoundingBoxDescent
        const x = (line.rect.left - box.left) / zoom
        const y = (line.rect.top - box.top) / zoom + (line.rect.height / zoom - up - down) / 2 + up
        g.fillText(line.text, x, y)
      }
    }
  }

  // The snow that was lying on the resort's name joins in
  for (const path of panel.querySelectorAll('.snowy-name path')) {
    const m = path.getScreenCTM()
    if (!m) continue
    for (const g of [ownG, whiteG]) {
      g.save()
      g.transform(m.a / zoom, 0, 0, m.d / zoom, (m.e - box.left) / zoom, (m.f - box.top) / zoom)
      g.fillStyle = '#fff'
      g.fill(new Path2D(path.getAttribute('d')))
      g.restore()
    }
  }

  const w = white.width
  const pixels = whiteG.getImageData(0, 0, w, white.height).data
  const bits = []
  for (let y = 0; y < white.height; y += 5) {
    for (let x = 0; x < w; x += 5) {
      const px = Math.min(w - 1, x + Math.floor(random(0, 4)))
      const py = Math.min(white.height - 1, y + Math.floor(random(0, 4)))
      if (pixels[(py * w + px) * 4 + 3] < 110 || Math.random() > 0.8) continue
      bits.push({
        x: px / SCALE,
        y: py / SCALE,
        speed: random(380, 900),
        size: random(0.75, 1.25),
        grow: random(0.1, 1.5) * random(0.3, 1),
        rise: random(-0.32, 0.2),
        sway: random(5, 30),
        wave: random(0.008, 0.02),
        phase: random(0, 6.3),
        lag: random(0, 0.05),
      })
    }
  }
  const rough = Array.from({ length: Math.ceil(height / ROW) }, () => random(0, 26))
  return { own, white, bits, rough, height }
}

// A text node can wrap onto several lines. Returns the text and position of each one.
function textLines(node) {
  const range = document.createRange()
  range.selectNodeContents(node)
  const rects = range.getClientRects()
  if (rects.length === 0) return []
  if (rects.length === 1) {
    // a space at the start only takes up room when something comes before it
    const text = node.data.replace(/\s+/g, ' ')
    return [{ text: node.previousSibling ? text : text.trimStart(), rect: rects[0] }]
  }
  const lines = []
  for (let i = 0; i < node.length; i++) {
    range.setStart(node, i)
    range.setEnd(node, i + 1)
    const rect = range.getBoundingClientRect()
    if (!rect.width) continue
    const last = lines.at(-1)
    if (last && Math.abs(last.rect.top - rect.top) < 2) last.text += node.data[i]
    else lines.push({ text: node.data[i], rect })
  }
  return lines
}

// The crumbling edge sweeps left to right: it starts at 0.2 s and takes 0.42 s
const SWEEP_FROM = 0.2
const SWEEP = 0.42

function drawWords(g, words, t, width) {
  const span = width + 60
  const front = ((t - SWEEP_FROM) / SWEEP) * span - 40
  const frost = Math.min(1, Math.max(0, (t - 0.03) / 0.13))
  let alive = front < width + 40

  if (alive) {
    words.rough.forEach((jag, i) => {
      const x = Math.max(0, front + jag)
      if (x >= width) return
      const strip = (image, opacity) => {
        if (opacity <= 0) return
        const w = width - x
        g.globalAlpha = opacity
        g.drawImage(image, x * SCALE, i * ROW * SCALE, w * SCALE, ROW * SCALE, x, i * ROW, w, ROW)
      }
      strip(words.own, 1 - frost)
      strip(words.white, frost)
    })
  }

  // Draw in four steps of opacity, so thousands of flakes need only four fills
  const steps = [[], [], [], []]
  for (const f of words.bits) {
    const jag = words.rough[Math.floor(f.y / ROW)] ?? 0
    const u = t - SWEEP_FROM - ((f.x + 40 - jag) / span) * SWEEP - f.lag
    if (u < -f.lag) {
      alive = true // still part of a word
      continue
    }
    const q = Math.max(0, u)
    const go = f.speed * q * Math.min(1, q * 3.2)
    const x = f.x + go
    if (x > width + SPILL - 20) continue
    alive = true
    const sway = Math.sin(x * f.wave + f.phase) - Math.sin(f.x * f.wave + f.phase)
    const y = f.y + go * f.rise + Math.min(1, q * 4) * f.sway * sway
    const opacity = x > width ? 1 - (x - width) / (SPILL - 20) : 1
    steps[Math.min(3, Math.floor(opacity * 4))].push(x, y, f.size + f.grow * Math.min(1, q * 5))
  }
  g.fillStyle = '#fff'
  steps.forEach((s, i) => {
    g.globalAlpha = (i + 1) / 4
    g.beginPath()
    for (let j = 0; j < s.length; j += 3) {
      g.moveTo(s[j] + s[j + 2], s[j + 1])
      g.arc(s[j], s[j + 1], s[j + 2], 0, 6.3)
    }
    g.fill()
  })
  g.globalAlpha = 1
  return alive
}

// Every flake has its own size, speed, path and start time. Near ones are bigger and faster.
function makeSquall(height) {
  return Array.from({ length: 700 }, () => {
    const near = Math.random() ** 1.9
    const curls = Math.random() < 0.45
    return {
      x: random(-60, -10),
      y: random(-130, height),
      // most arrive mid-gust, a few early and a few late
      delay: (0.3 * (Math.random() + Math.random()) - 0.1) * 0.85 + 0.3,
      near,
      speed: (470 + 820 * near) * random(0.85, 1.2),
      size: 1 + near * near * 4.6 * random(0.7, 1.2),
      slope: random(0.02, 0.2),
      sway1: curls ? random(24, 60) : random(8, 34),
      wave1: random(0.006, 0.013),
      phase1: random(0, 6.3),
      sway2: random(2, 9),
      wave2: random(0.02, 0.05),
      phase2: random(0, 6.3),
      curl: curls ? random(14, 46) : 0,
      spin: random(7, 12),
    }
  })
}

function flakeAt(f, u) {
  const go = f.speed * u
  const x = f.x + go
  const sway = f.sway1 * Math.sin(x * f.wave1 + f.phase1) + f.sway2 * Math.sin(x * f.wave2 + f.phase2)
  const turn = f.spin * u + f.phase1
  return [x + f.curl * Math.sin(turn), f.y + go * f.slope + sway + f.curl * Math.cos(turn)]
}

function drawSquall(g, flakes, t, width) {
  let alive = false
  g.lineCap = 'round'
  for (const f of flakes) {
    const u = t - f.delay
    if (u < 0) {
      alive = true
      continue
    }
    const [x, y] = flakeAt(f, u)
    if (x > width + SPILL + 20) continue
    alive = true
    const fade = x > width ? Math.max(0, 1 - (x - width) / (SPILL - 30)) : 1
    const opacity = fade * (f.near > 0.75 ? 0.72 : 0.6 + 0.4 * f.near)
    if (opacity <= 0) continue
    g.globalAlpha = opacity
    if (f.size > 3.4) {
      // close to the camera: a soft, out-of-focus flake
      const r = f.size * 1.7
      const blur = g.createRadialGradient(x, y, 0, x, y, r)
      blur.addColorStop(0, '#fff')
      blur.addColorStop(0.45, 'rgba(255,255,255,.9)')
      blur.addColorStop(1, 'rgba(255,255,255,0)')
      g.fillStyle = blur
      g.beginPath()
      g.arc(x, y, r, 0, 7)
      g.fill()
    } else {
      const [px, py] = flakeAt(f, Math.max(0, u - 0.0045))
      g.strokeStyle = '#fff'
      g.lineWidth = f.size * 1.8
      g.beginPath()
      g.moveTo(px, py)
      g.lineTo(x, y)
      g.stroke()
    }
  }
  g.globalAlpha = 1
  return alive
}
