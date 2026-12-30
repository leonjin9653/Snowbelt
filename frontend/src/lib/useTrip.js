import { useCallback, useState } from 'react'
import { fetchRoute } from '../api.js'
import { straightLineKm } from './distance.js'
import { findMe } from './findMe.js'

// The visitor's own trip to one hill, once they press "Use my location".
// Status: idle | locating | loading (route on the way) | drive (trip is the road route) |
// straight (no route, so trip is straight-line km) | denied | unavailable
export function useTrip(facts) {
  const [state, setState] = useState({ status: 'idle', trip: null })

  const locate = useCallback(async () => {
    // Keep an earlier trip on screen while a new one loads
    setState((s) => ({ ...s, status: 'locating' }))
    const { origin, problem } = await findMe()
    if (problem) {
      setState({ status: problem, trip: null })
      return
    }
    setState((s) => ({ ...s, status: 'loading' }))
    try {
      const route = await fetchRoute(origin.lat, origin.lng, facts.slug)
      setState({ status: 'drive', trip: { ...route, origin } })
    } catch {
      const km = straightLineKm(origin.lat, origin.lng, facts.latitude, facts.longitude)
      setState({ status: 'straight', trip: { km, minutes: null } })
    }
  }, [facts])

  return [state, locate]
}
