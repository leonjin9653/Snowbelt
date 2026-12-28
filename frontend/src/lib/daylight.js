// Is it dark in southern Ontario? Uses the standard sunrise equation for Toronto, so the
// theme needs no library and no extra request. Good to within a few minutes.
const LATITUDE = 43.65
const LONGITUDE = -79.38
const DAY_MS = 24 * 60 * 60 * 1000
const J2000 = Date.UTC(2000, 0, 1, 12)
const rad = (deg) => (deg * Math.PI) / 180

// Sunrise and sunset (as Dates) for the solar day nearest to `date`
export function sunTimes(date) {
  const n = Math.round((date - J2000) / DAY_MS + LONGITUDE / 360)
  const noon = n - LONGITUDE / 360
  const anomaly = rad((357.5291 + 0.98560028 * noon) % 360)
  const centre =
    1.9148 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly) + 0.0003 * Math.sin(3 * anomaly)
  const ecliptic = anomaly + rad(centre + 180 + 102.9372)
  const transit = noon + 0.0053 * Math.sin(anomaly) - 0.0069 * Math.sin(2 * ecliptic)
  const declination = Math.asin(Math.sin(ecliptic) * Math.sin(rad(23.44)))
  // -0.833 degrees: the sun's top edge touching the horizon, allowing for the air bending light
  const cosHour =
    (Math.sin(rad(-0.833)) - Math.sin(rad(LATITUDE)) * Math.sin(declination)) /
    (Math.cos(rad(LATITUDE)) * Math.cos(declination))
  const half = Math.acos(cosHour) / (2 * Math.PI)
  const toDate = (days) => new Date(J2000 + days * DAY_MS)
  return { sunrise: toDate(transit - half), sunset: toDate(transit + half) }
}

export function isNight(date = new Date()) {
  const { sunrise, sunset } = sunTimes(date)
  return date < sunrise || date >= sunset
}
