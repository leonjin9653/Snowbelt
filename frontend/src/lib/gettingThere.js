import cityDriveTimes from '../data/cityDriveTimes.json'

// Cities further than this aren't a day trip, so their row is left out
const MAX_MINUTES = 150

// Drive times from city centres to one hill, nearest first, rounded to 5 minutes:
// a city is too big for "94 min" to mean anything. Built into the page.
export function cityTrips(slug, cities = cityDriveTimes.cities) {
  return cities
    .map(({ name, resorts }) => ({ name, ...resorts[slug] }))
    .filter((c) => c.minutes != null && c.minutes <= MAX_MINUTES)
    .sort((a, b) => a.minutes - b.minutes)
    .map(({ name, minutes, km }) => ({
      name,
      minutes: Math.max(5, Math.round(minutes / 5) * 5),
      km: Math.round(km),
    }))
}

// Google Maps directions to the hill, found by name: a pin can sit on the slopes, far
// from the entrance. The visitor's location is never in the link; Google asks for it.
export function directionsUrl({ name, area }) {
  const kind = /ski|resort/i.test(name) ? '' : ' ski hill'
  const destination = `${name}${kind}, ${area.split(',')[0]}, Ontario`
  return `https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=${encodeURIComponent(destination)}`
}
