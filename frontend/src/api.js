// Talks to the snowbelt API. The base URL comes from VITE_API_URL (see .env.example).
const API_URL = (import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:8000').replace(/\/$/, '')

export class NotFoundError extends Error {}

// Give up on a request after this long, so a weak signal ends in "Try again", not in waiting
const LIMIT_MS = 15 * 1000

async function getJson(path) {
  const response = await fetch(`${API_URL}${path}`, { signal: AbortSignal.timeout?.(LIMIT_MS) })
  if (response.status === 404) throw new NotFoundError(path)
  if (!response.ok) throw new Error(`HTTP ${response.status} from ${path}`)
  return response.json()
}

export async function fetchResorts() {
  const resorts = await getJson('/resorts')
  if (import.meta.env.DEV) {
    const { withSampleSnow } = await import('./dev/sampleSnow.js')
    return withSampleSnow(resorts)
  }
  return resorts
}

// A resort's details, started the moment it's clicked so the sidebar change never
// adds waiting. The panel then reuses that request if it's under 10 seconds old.
const EARLY_MS = 10 * 1000
const early = new Map()

export function prefetchResort(slug) {
  const hit = early.get(slug)
  if (hit && Date.now() - hit.at < EARLY_MS) return
  const promise = getJson(`/resorts/${encodeURIComponent(slug)}`)
  // The panel reports the error when it reads this; forget a failed request, so the
  // panel's "Try again" really asks again instead of getting the same failure back
  promise.catch(() => {
    if (early.get(slug)?.promise === promise) early.delete(slug)
  })
  early.set(slug, { promise, at: Date.now() })
}

export function fetchResort(slug) {
  const hit = early.get(slug)
  if (hit && Date.now() - hit.at < EARLY_MS) return hit.promise
  return getJson(`/resorts/${encodeURIComponent(slug)}`)
}

// This season's days at one hill, and its last 48 h of weather (resort pages only)
export function fetchHistory(slug) {
  return getJson(`/resorts/${encodeURIComponent(slug)}/history`)
}

// Driving time to every resort from a point already rounded to 2 decimals (D7)
export function fetchDriveTimes(lat, lng) {
  return getJson(`/drive-times?lat=${lat}&lng=${lng}`)
}

// The road route from a rounded point to one resort (D25). Kept for the visit, so
// clicking back and forth between resorts doesn't ask again.
const routes = new Map()
export function fetchRoute(lat, lng, slug) {
  const key = `${lat},${lng},${slug}`
  if (!routes.has(key)) {
    const promise = getJson(`/route?lat=${lat}&lng=${lng}&resort=${encodeURIComponent(slug)}`)
    promise.catch(() => routes.delete(key)) // a failure can be tried again later
    routes.set(key, promise)
  }
  return routes.get(key)
}
