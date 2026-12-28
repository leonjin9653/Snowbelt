// Recolours CARTO's grey map tiles into our palette (D23) with an SVG filter:
// each pixel's lightness picks a colour from a list of stops, so land, water, roads
// and place names each land on their own token colour.

// How light CARTO's light_all tiles are, measured from real tiles on Dec 28 (RGB).
// Both themes start from light_all: its place names are dark on light, so they can be
// mapped to any text colour. dark_all draws names about as dark as its lakes at the
// zoom we open at, so no colour map could make them readable (also measured).
const TILE = { water: [212, 218, 220], land: [250, 250, 248] }

// The same weights the filter uses to turn a pixel grey (feColorMatrix below)
export const LUMA = [0.2126, 0.7152, 0.0722]

export function lightness([r, g, b]) {
  return (LUMA[0] * r + LUMA[1] * g + LUMA[2] * b) / 255
}

export function hexToRgb(hex) {
  const value = hex.trim().replace('#', '')
  return [0, 2, 4].map((i) => parseInt(value.slice(i, i + 2), 16))
}

// Lightness stops: [tile lightness, colour token value]. Place names are the darkest
// pixels, so they take the text colour; roads are the lightest. The same stops work
// for both themes because the tokens carry the day or night colours.
export function tintStops(colors) {
  return [
    [0, colors.text],
    [0.55, colors.text],
    [lightness(TILE.water), colors.water],
    [lightness(TILE.land), colors.land],
    [1, colors.road],
  ]
}

// One channel's feFuncR/G/B tableValues: `samples` evenly spaced points from 0 to 1,
// each the stop colours blended at that lightness
export function tableValues(stops, channel, samples = 33) {
  const rgb = stops.map(([at, hex]) => [at, hexToRgb(hex)[channel] / 255])
  const values = []
  for (let i = 0; i < samples; i++) {
    const at = i / (samples - 1)
    let next = rgb.findIndex(([stop]) => stop >= at)
    if (next <= 0) next = Math.max(next, 1)
    const [a, va] = rgb[next - 1]
    const [b, vb] = rgb[next]
    const t = b === a ? 1 : Math.min(1, Math.max(0, (at - a) / (b - a)))
    values.push(Math.round((va + (vb - va) * t) * 1000) / 1000)
  }
  return values.join(' ')
}
