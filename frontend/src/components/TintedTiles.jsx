import L from 'leaflet'
import { useEffect, useState } from 'react'
import { useMap } from 'react-leaflet'
import { TILE_CREDIT, TILES } from '../lib/mapTiles.js'
import { tintPixels, tintStops, tintTable } from '../lib/mapTint.js'
import { useTheme } from '../lib/useTheme.js'

// A Leaflet tile layer that draws each tile on a canvas and recolours its pixels.
// An SVG filter over the whole layer is less code, but Safari ignores it there, so
// iPhones got the plain grey map, bright even at night.
const TintedLayer = L.TileLayer.extend({
  createTile(coords, done) {
    const canvas = document.createElement('canvas')
    const image = new Image()
    canvas.complete = false // Leaflet reads this to cancel tiles it no longer needs
    canvas.alt = ''
    image.crossOrigin = 'anonymous' // without it, browsers won't let us read the pixels
    image.onload = () => {
      canvas.image = image // kept, so a theme change can recolour without downloading
      canvas.width = image.naturalWidth
      canvas.height = image.naturalHeight
      this.paint(canvas)
      canvas.complete = true
      done(null, canvas)
    }
    image.onerror = () => {
      canvas.complete = true
      done(new Error('Map tile failed to load'), canvas)
    }
    image.src = this.getTileUrl(coords)
    return canvas
  },

  paint(canvas) {
    const context = canvas.getContext('2d', { willReadFrequently: true })
    context.drawImage(canvas.image, 0, 0)
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height)
    tintPixels(pixels.data, this.table)
    context.putImageData(pixels, 0, 0)
  },

  setTable(table) {
    this.table = table
    for (const { el } of Object.values(this._tiles ?? {})) if (el.image) this.paint(el)
  },
})

function readTable() {
  const style = getComputedStyle(document.documentElement)
  const read = (name) => style.getPropertyValue(`--map-${name}`).trim()
  return tintTable(
    tintStops({ land: read('land'), water: read('water'), road: read('road'), text: read('text') }),
  )
}

// The map's background tiles in our palette, for the main map and the small one
export function TintedTiles({ credit = TILE_CREDIT }) {
  const map = useMap()
  const theme = useTheme()
  const [layer] = useState(() => new TintedLayer(TILES, { attribution: credit, subdomains: 'abcd' }))

  // Colours first (this effect runs before the next), and again when the theme changes
  useEffect(() => layer.setTable(readTable()), [layer, theme])
  useEffect(() => {
    layer.addTo(map)
    return () => layer.remove()
  }, [layer, map])
  return null
}
