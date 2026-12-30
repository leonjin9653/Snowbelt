import { roundCoord } from './distance.js'

// Asks the browser where the visitor is. Call it only when they press a button (D7).
// The point is rounded to about 1 km before it goes anywhere, and nothing is saved.
// Resolves to { origin: {lat, lng} }, or { problem: 'denied' | 'unavailable' }.
export function findMe(geolocation = globalThis.navigator?.geolocation) {
  if (!geolocation) return Promise.resolve({ problem: 'unavailable' })
  return new Promise((resolve) => {
    geolocation.getCurrentPosition(
      ({ coords }) =>
        resolve({ origin: { lat: roundCoord(coords.latitude), lng: roundCoord(coords.longitude) } }),
      (error) =>
        resolve({ problem: error.code === error.PERMISSION_DENIED ? 'denied' : 'unavailable' }),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 10 * 60 * 1000 },
    )
  })
}
