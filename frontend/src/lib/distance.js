// Distance from the user to each resort. Plain functions, no React (tested in distance.test.js).

// Rounding to 2 decimals keeps a location to about 1 km before it leaves the browser (D7)
export function roundCoord(value) {
  return Math.round(value * 100) / 100
}

const EARTH_RADIUS_KM = 6371

// Straight-line ("as the crow flies") distance between two points, in km.
// The fallback when drive times are unavailable: free, instant, works offline.
export function straightLineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(a))
}

// {slug: {km, minutes: null, straight: true}} for every resort, from the user's point
export function straightLineDistances(resorts, lat, lng) {
  return Object.fromEntries(
    resorts.map((r) => [
      r.slug,
      { km: straightLineKm(lat, lng, r.latitude, r.longitude), minutes: null, straight: true },
    ]),
  )
}

// "12 km", or "under 1 km" rather than "0 km" when you're nearly there
function kmText(km) {
  return km < 0.5 ? 'under 1 km' : `${Math.round(km)} km`
}

// "50 min drive", "1 h 25 min drive", "2 h drive"; null when unknown
export function formatDrive(minutes) {
  if (minutes == null || !Number.isFinite(minutes)) return null
  minutes = Math.round(minutes)
  if (minutes < 1) return 'Under 1 min drive'
  if (minutes < 60) return `${minutes} min drive`
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m ? `${h} h ${m} min drive` : `${h} h drive`
}

// What a row says about distance: drive time when known, else straight-line km
export function formatDistance(distance) {
  if (!distance) return null
  if (distance.minutes != null) return formatDrive(distance.minutes)
  if (distance.km != null) return `${kmText(distance.km)} away`
  return null
}

// A number to sort by: drive minutes when known, else straight-line km. A list is
// normally all one kind (drive times, or the fallback); a resort ORS can't route
// to keeps its km, which is close to minutes on Ontario highways.
export function distanceRank(distance) {
  if (!distance) return Infinity
  if (distance.minutes != null) return distance.minutes
  if (distance.km != null) return distance.km
  return Infinity
}

// The panel's trip line: "1 h 34 min drive, 199 km by road", or the straight-line
// fallback "About 95 km away in a straight line". null when there's nothing to say.
export function tripText(trip) {
  if (!trip) return null
  if (trip.minutes != null) {
    const km = trip.km == null ? '' : `, ${kmText(trip.km)} by road`
    return `${formatDrive(trip.minutes)}${km}`
  }
  if (trip.km != null && trip.km < 0.5) return 'Under 1 km away in a straight line'
  if (trip.km != null) return `About ${kmText(trip.km)} away in a straight line`
  return null
}
