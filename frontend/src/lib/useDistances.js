import { useCallback, useState } from 'react'
import { fetchDriveTimes } from '../api.js'
import { roundCoord, straightLineDistances } from './distance.js'

// Asks for the user's location only when they tap the button (D7), then fills in
// distances: straight-line km at once, replaced by drive times when the API answers.
// Status: idle | locating | loading (straight-line shown, drive times on the way) |
// drive | straight (drive times failed) | denied | unavailable
export function useDistances(resorts) {
  const [state, setState] = useState({ status: 'idle', distances: null })

  const locate = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setState({ status: 'unavailable', distances: null })
      return
    }
    setState((s) => ({ ...s, status: 'locating' }))
    navigator.geolocation.getCurrentPosition(
      (position) => {
        // Rounded before it goes anywhere: about 1 km. Nothing is saved.
        const lat = roundCoord(position.coords.latitude)
        const lng = roundCoord(position.coords.longitude)
        const straight = straightLineDistances(resorts ?? [], lat, lng)
        setState({ status: 'loading', distances: straight })
        fetchDriveTimes(lat, lng)
          .then((data) => {
            // Keep the straight-line km for any resort ORS couldn't route to
            const merged = Object.fromEntries(
              Object.entries(straight).map(([slug, fallback]) => {
                const drive = data.resorts?.[slug]
                return [slug, drive?.minutes != null ? drive : fallback]
              }),
            )
            setState({ status: 'drive', distances: merged })
          })
          .catch(() => setState({ status: 'straight', distances: straight }))
      },
      (error) => {
        setState({ status: error.code === error.PERMISSION_DENIED ? 'denied' : 'unavailable', distances: null })
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 10 * 60 * 1000 },
    )
  }, [resorts])

  return [state, locate]
}
