import { tableValues, tintStops } from '../lib/mapTint.js'

const CHANNELS = ['R', 'G', 'B']

function readColors() {
  const style = getComputedStyle(document.documentElement)
  const read = (name) => style.getPropertyValue(name).trim()
  return {
    land: read('--map-land'),
    water: read('--map-water'),
    road: read('--map-road'),
    text: read('--map-text'),
  }
}

// An SVG filter that recolours the tiles (app.css applies it to the tile pane).
// It re-reads the colour tokens on every render; ResortMap re-renders it when the
// theme changes, which is when the tokens change.
export function MapTintFilter() {
  const stops = tintStops(readColors())
  return (
    <svg className="map-tint-defs" aria-hidden="true" focusable="false">
      <filter id="map-tint" colorInterpolationFilters="sRGB">
        {/* Grey first (luminance), then look each grey up in the colour table */}
        <feColorMatrix
          type="matrix"
          values="0.2126 0.7152 0.0722 0 0  0.2126 0.7152 0.0722 0 0  0.2126 0.7152 0.0722 0 0  0 0 0 1 0"
        />
        <feComponentTransfer>
          {CHANNELS.map((c, i) => {
            const Func = `feFunc${c}`
            return <Func key={c} type="table" tableValues={tableValues(stops, i)} />
          })}
        </feComponentTransfer>
      </filter>
    </svg>
  )
}
