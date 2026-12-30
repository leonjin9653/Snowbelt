// Recolours CARTO's grey map tiles into our palette (D23): each pixel's lightness picks
// a colour from a list of stops, so land, water, roads and place names each land on
// their own token colour. TintedTiles.jsx runs it on every tile.

// How light CARTO's light_all tiles are, measured from real tiles on Dec 28 (RGB).
// Both themes start from light_all: its place names are dark on light, so they can be
// mapped to any text colour. dark_all draws names about as dark as its lakes at the
// zoom we open at, so no colour map could make them readable (also measured).
const TILE = { water: [212, 218, 220], land: [250, 250, 248] }

// How much each of red, green and blue counts towards how light a pixel looks
const LUMA = [0.2126, 0.7152, 0.0722]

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

// The [r, g, b] for each lightness from 0 to 255, blended between the stops. Worked out
// once per theme, so recolouring a pixel is only a lookup.
export function tintTable(stops) {
  const rgb = stops.map(([at, hex]) => [at, hexToRgb(hex)])
  return Array.from({ length: 256 }, (_, i) => {
    const at = i / 255
    const next = Math.max(1, rgb.findIndex(([stop]) => stop >= at))
    const [a, from] = rgb[next - 1]
    const [b, to] = rgb[next]
    const t = Math.min(1, Math.max(0, (at - a) / (b - a)))
    return from.map((v, c) => Math.round(v + (to[c] - v) * t))
  })
}

// Recolours pixels in place. `data` is canvas image data: r, g, b, opacity, r, g, …
export function tintPixels(data, table) {
  for (let i = 0; i < data.length; i += 4) {
    const light = LUMA[0] * data[i] + LUMA[1] * data[i + 1] + LUMA[2] * data[i + 2]
    const [r, g, b] = table[Math.round(light)]
    data[i] = r
    data[i + 1] = g
    data[i + 2] = b
  }
}
