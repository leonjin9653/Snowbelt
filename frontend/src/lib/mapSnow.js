import { snowIntensity, weatherIsStale } from './format.js'

const LOTS_IN_24H_CM = 10

// How hard it snows over the whole map: 'light', 'moderate' or 'heavy'.
// There is always a gentle, decorative snowfall ('light'). Selecting a resort makes it
// heavier if it is snowing there now, or if snow fell there in the past 24 hours.
export function mapSnow(resort, now = new Date()) {
  if (!resort) return 'light'
  const weather = resort.weather
  const hour = weather && !weatherIsStale(weather, now) ? snowIntensity(weather.snowfall_cm) : null
  const day = resort.snowfall_24h_cm ?? 0 // not reported: don't add snow
  if (hour === 'moderate' || hour === 'heavy' || day >= LOTS_IN_24H_CM) return 'heavy'
  if (hour === 'light' || day > 0) return 'moderate'
  return 'light'
}
