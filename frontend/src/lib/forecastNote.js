// One plain sentence about the snow in the forecast, for the resort page:
// "About 8 cm of snow expected in the next 24 hours, then little or none."
// It covers the days shown under it, no more. Facts only: amounts and timing. It never judges a day as good or bad, because
// ranking is Leon's to write.

import { forecastDays } from './format.js'

const HOUR_MS = 60 * 60 * 1000
const NOTICEABLE_CM = 1 // under this, it reads as "little or no snow"

function total(hours) {
  const known = hours.map((h) => h.snowfall_cm).filter((cm) => cm != null)
  return known.length ? known.reduce((a, b) => a + b, 0) : null
}

// `forecast` is the API's hourly forecast (valid_at, snowfall_cm). null when there's
// nothing to say: no forecast, or no snowfall amounts in it.
export function forecastNote(forecast, now = new Date()) {
  if (!forecast?.length) return null
  const cutoff = now.getTime() + 24 * HOUR_MS
  const shown = forecastDays(forecast, now).flatMap((day) => day.hours)
  const soonHours = shown.filter((h) => new Date(h.valid_at).getTime() <= cutoff)
  const laterHours = shown.filter((h) => new Date(h.valid_at).getTime() > cutoff)
  const soon = total(soonHours)
  const later = total(laterHours)
  if (soon == null && later == null) return null

  const soonText = soon != null && soon >= NOTICEABLE_CM ? `About ${Math.round(soon)} cm` : null
  const laterText = later != null && later >= NOTICEABLE_CM ? `about ${Math.round(later)} cm` : null

  if (soonText && laterText) {
    return `${soonText} of snow expected in the next 24 hours, and ${laterText} more after that.`
  }
  if (soonText) {
    // Only say "then little or none" when the forecast reaches past 24 hours
    return later == null
      ? `${soonText} of snow expected in the next 24 hours.`
      : `${soonText} of snow expected in the next 24 hours, then little or none.`
  }
  if (laterText) {
    return soon == null
      ? `${laterText[0].toUpperCase()}${laterText.slice(1)} of snow expected after the next 24 hours.`
      : `Little or no snow expected in the next 24 hours, then ${laterText}.`
  }
  return 'Little or no snow expected in the forecast.'
}
