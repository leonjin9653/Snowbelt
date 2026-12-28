import { useEffect, useState } from 'react'
import { fetchRoute } from '../api.js'

// The road route from the visitor's rounded point to the open resort, once location
// is on (D25). { route, failed }: route is null while loading or when it failed.
export function useRoute(origin, slug) {
  const key = origin && slug ? `${origin.lat},${origin.lng},${slug}` : null
  const [result, setResult] = useState({ key: null, route: null, failed: false })
  const lat = origin?.lat
  const lng = origin?.lng

  useEffect(() => {
    if (lat == null || lng == null || !slug) return
    let current = true // ignore an answer for a resort that's no longer open
    const key = `${lat},${lng},${slug}`
    fetchRoute(lat, lng, slug)
      .then((route) => current && setResult({ key, route, failed: false }))
      .catch(() => current && setResult({ key, route: null, failed: true }))
    return () => {
      current = false
    }
  }, [lat, lng, slug])

  // An answer for a different resort (or none yet) counts as still loading
  return result.key === key ? result : { key, route: null, failed: false }
}
