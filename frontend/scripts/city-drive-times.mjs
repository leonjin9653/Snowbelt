// Makes src/data/cityDriveTimes.json: driving time from seven cities to every hill.
// Run by hand, from frontend/, when a hill is added or moved:
//   node scripts/city-drive-times.mjs
//
// It asks snowbelt's own API (one OpenRouteService call per city), so it needs no key.
// Saving the results is fine: OpenRouteService licenses them CC BY-SA 4.0
// (https://account.heigit.org/info/tos, read Dec 29, 2026), as long as we credit it.
import { writeFileSync } from 'node:fs'

const API = 'https://snowbelt-api.vercel.app'

// Each city's centre, to 2 decimals (what the API accepts)
const CITIES = [
  ['Toronto', 43.65, -79.38],
  ['Mississauga', 43.59, -79.64],
  ['Hamilton', 43.26, -79.87],
  ['Kitchener-Waterloo', 43.46, -80.52],
  ['London', 42.98, -81.25],
  ['Barrie', 44.39, -79.69],
  ['Oshawa', 43.9, -78.86],
]

const cities = []
for (const [name, lat, lng] of CITIES) {
  const response = await fetch(`${API}/drive-times?lat=${lat}&lng=${lng}`)
  if (!response.ok) throw new Error(`${name}: HTTP ${response.status}. Nothing was saved.`)
  const { resorts } = await response.json()
  cities.push({ name, resorts })
}

const file = new URL('../src/data/cityDriveTimes.json', import.meta.url)
const readOn = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Toronto' })
writeFileSync(file, JSON.stringify({ readOn, cities }, null, 1) + '\n')
console.log(`Saved ${cities.length} cities x ${Object.keys(cities[0].resorts).length} hills.`)
