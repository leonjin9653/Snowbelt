// The map tiles, shared by the main map and the resort pages' small map.
// CARTO's Positron tiles (light_all), recoloured to our day or night palette by
// TintedTiles.jsx (D23). Since Sept 2026 they need a free key
// (carto.com/basemaps/apikey). The key is public by design (every tile URL carries it);
// restrict it to our domain in CARTO's dashboard. Without a key the tiles show an
// "API KEY REQUIRED" watermark.
const CARTO_KEY = import.meta.env.VITE_CARTO_KEY ?? ''
if (!CARTO_KEY) console.warn('VITE_CARTO_KEY is not set, so map tiles will be watermarked.')

export const TILES = `https://{s}.basemaps.cartocdn.com/rastertiles/light_all/{z}/{x}/{y}.png?key=${encodeURIComponent(CARTO_KEY)}`

export const TILE_CREDIT =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, ' +
  '&copy; <a href="https://carto.com/attribution/">CARTO</a>'

// Their terms ask for this wherever a drive time or route shows
export const ROUTE_CREDIT =
  '&copy; <a href="https://openrouteservice.org/">openrouteservice</a> by HeiGIT'
