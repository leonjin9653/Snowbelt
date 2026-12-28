// Talks to the snowbelt API. The base URL comes from VITE_API_URL (see .env.example).
const API_URL = (import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:8000').replace(/\/$/, '')

export class NotFoundError extends Error {}

async function getJson(path) {
  const response = await fetch(`${API_URL}${path}`)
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

export function fetchResort(slug) {
  return getJson(`/resorts/${encodeURIComponent(slug)}`)
}

// Driving time to every resort from a point already rounded to 2 decimals (D7)
export function fetchDriveTimes(lat, lng) {
  return getJson(`/drive-times?lat=${lat}&lng=${lng}`)
}
