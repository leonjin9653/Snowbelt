// Cloud texture for the loading fog: fractal ("fbm") value noise, painted once onto a
// small canvas and stretched by CSS, so it stays soft and costs nothing to animate.

const smooth = (t) => t * t * (3 - 2 * t)

// A repeatable pseudo-random value in 0..1 for a grid corner
function hash(x, y, seed) {
  let h = (x * 374761393 + y * 668265263 + seed * 982451653) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

// Smooth noise: random values at whole-number points, blended in between
export function valueNoise(x, y, seed) {
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  const sx = smooth(x - x0)
  const sy = smooth(y - y0)
  const top = hash(x0, y0, seed) * (1 - sx) + hash(x0 + 1, y0, seed) * sx
  const bottom = hash(x0, y0 + 1, seed) * (1 - sx) + hash(x0 + 1, y0 + 1, seed) * sx
  return top * (1 - sy) + bottom * sy
}

// Layers of noise, each twice as fine and half as strong: billows with wispy edges.
// Always 0..1.
export function fbm(x, y, seed, octaves = 5) {
  let total = 0
  let strength = 0.5
  let scale = 1
  let max = 0
  for (let i = 0; i < octaves; i++) {
    total += valueNoise(x * scale, y * scale, seed + i * 17) * strength
    max += strength
    strength *= 0.5
    scale *= 2
  }
  return total / max
}

export function rgba(colour) {
  const probe = document.createElement('canvas').getContext('2d')
  probe.fillStyle = colour
  const hex = probe.fillStyle // the browser normalises any colour to #rrggbb or rgba()
  if (hex.startsWith('#')) return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  return hex.match(/[\d.]+/g).slice(0, 3).map(Number)
}

// Paints one bank of cloud. cover: how much of it is solid (0..1); density(u, v):
// where the bank is thick (u, v from 0 to 1 across the canvas).
export function paintFog(canvas, { seed, colour, light, scale = 3, cover = 0.5, density = () => 1 }) {
  const { width, height } = canvas
  const g = canvas.getContext('2d')
  const image = g.createImageData(width, height)
  const [r1, g1, b1] = rgba(colour)
  const [r2, g2, b2] = rgba(light)
  const aspect = width / height
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const u = x / width
      const v = y / height
      const n = fbm(u * scale * aspect, v * scale, seed)
      const lift = n * density(u, v)
      const a = smooth(Math.min(1, Math.max(0, (lift - (1 - cover) * 0.6) / 0.38)))
      const shine = smooth(Math.min(1, Math.max(0, (n - 0.5) / 0.3))) // brighter billow tops
      const i = (y * width + x) * 4
      image.data[i] = r1 + (r2 - r1) * shine
      image.data[i + 1] = g1 + (g2 - g1) * shine
      image.data[i + 2] = b1 + (b2 - b1) * shine
      image.data[i + 3] = a * 255
    }
  }
  g.putImageData(image, 0, 0)
}
