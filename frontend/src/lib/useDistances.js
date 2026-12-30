import { useCallback, useState } from 'react'
import { fetchDriveTimes } from '../api.js'
import { straightLineDistances } from './distance.js'
import { findMe } from './findMe.js'

// Asks for the user's location only when they tap the button (D7), then fills in
// distances: straight-line km at once, replaced by drive times when the API answers.
// origin: the rounded point, kept in memory for the route line (never saved).
// Status: idle | locating | loading (straight-line shown, drive times on the way) |
// drive | straight (drive times failed) | denied | unavailable
export function useDistances(resorts) {
  const [state, setState] = useState({ status: 'idle', distances: null, origin: null })

  const locate = useCallback(async () => {
    setState((s) => ({ ...s, status: 'locating' }))
    const { origin, problem } = await findMe()
    if (problem) {
      setState({ status: problem, distances: null, origin: null })
      return
    }
    const straight = straightLineDistances(resorts ?? [], origin.lat, origin.lng)
    setState({ status: 'loading', distances: straight, origin })
    try {
      const data = await fetchDriveTimes(origin.lat, origin.lng)
      // Keep the straight-line km for any resort ORS couldn't route to
      const merged = Object.fromEntries(
        Object.entries(straight).map(([slug, fallback]) => {
          const drive = data.resorts?.[slug]
          return [slug, drive?.minutes != null ? drive : fallback]
        }),
      )
      setState({ status: 'drive', distances: merged, origin })
    } catch {
      setState({ status: 'straight', distances: straight, origin })
    }
  }, [resorts])

  return [state, locate]
}
