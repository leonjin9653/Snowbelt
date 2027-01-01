import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchDriveTimes } from '../api.js'
import { straightLineDistances } from './distance.js'
import { findMe } from './findMe.js'
import { forgetPlace, savedPlace, savePlace } from './place.js'

// Asks for the user's location only when they tap the button (D7), then fills in
// distances: straight-line km at once, replaced by drive times when the API answers.
// After a reload, the point this tab already has is used again, without asking (D30).
// origin: the rounded point, for the route line.
// quiet: the distances came back by themselves, so there's nothing to announce.
// Status: idle | locating | loading (straight-line shown, drive times on the way) |
// drive | straight (drive times failed) | denied | unavailable
export function useDistances(resorts) {
  const [state, setState] = useState({ status: 'idle', distances: null, origin: null, quiet: false })

  const measure = useCallback(async (origin, quiet) => {
    const straight = straightLineDistances(resorts ?? [], origin.lat, origin.lng)
    setState({ status: 'loading', distances: straight, origin, quiet })
    try {
      const data = await fetchDriveTimes(origin.lat, origin.lng)
      // Keep the straight-line km for any resort ORS couldn't route to
      const merged = Object.fromEntries(
        Object.entries(straight).map(([slug, fallback]) => {
          const drive = data.resorts?.[slug]
          return [slug, drive?.minutes != null ? drive : fallback]
        }),
      )
      setState({ status: 'drive', distances: merged, origin, quiet })
    } catch {
      setState({ status: 'straight', distances: straight, origin, quiet })
    }
  }, [resorts])

  const locate = useCallback(async () => {
    setState((s) => ({ ...s, status: 'locating', quiet: false }))
    const { origin, problem } = await findMe()
    if (problem) {
      forgetPlace()
      setState({ status: problem, distances: null, origin: null, quiet: false })
      return
    }
    savePlace(origin)
    await measure(origin, false)
  }, [measure])

  // Once, when the hills first arrive
  const looked = useRef(false)
  useEffect(() => {
    if (!resorts || looked.current) return
    looked.current = true
    const origin = savedPlace()
    if (origin) queueMicrotask(() => measure(origin, true))
  }, [resorts, measure])

  return [state, locate]
}
