import { useCallback, useEffect, useState } from 'react'
import { fetchRoute } from '../api.js'
import { straightLineKm } from './distance.js'
import { findMe } from './findMe.js'
import { forgetPlace, savedPlace, savePlace } from './place.js'

// The visitor's own trip to one hill, once they press "Use my location" here or on the
// map: the point stays in the tab (D30), so this page doesn't ask again.
// Status: idle | locating | loading (route on the way) | drive (trip is the road route) |
// straight (no route, so trip is straight-line km) | denied | unavailable
export function useTrip(facts) {
  const [state, setState] = useState({ status: 'idle', trip: null })

  const plan = useCallback(async (origin) => {
    setState((s) => ({ ...s, status: 'loading' }))
    try {
      const route = await fetchRoute(origin.lat, origin.lng, facts.slug)
      setState({ status: 'drive', trip: { ...route, origin } })
    } catch {
      const km = straightLineKm(origin.lat, origin.lng, facts.latitude, facts.longitude)
      setState({ status: 'straight', trip: { km, minutes: null } })
    }
  }, [facts])

  const locate = useCallback(async () => {
    // Keep an earlier trip on screen while a new one loads
    setState((s) => ({ ...s, status: 'locating' }))
    const { origin, problem } = await findMe()
    if (problem) {
      forgetPlace()
      setState({ status: problem, trip: null })
      return
    }
    savePlace(origin)
    await plan(origin)
  }, [plan])

  // After the page has loaded, so the first drawing matches the built page
  useEffect(() => {
    const origin = savedPlace()
    if (origin) queueMicrotask(() => plan(origin))
  }, [plan])

  return [state, locate]
}
