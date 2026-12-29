import { straightLineKm } from './distance.js'

// The `count` hills closest to `facts` in a straight line, nearest first, with the
// distance in km. Worked out when the pages are built, so it's plain text in the page.
export function nearestHills(facts, allFacts, count = 3) {
  return allFacts
    .filter((other) => other.slug !== facts.slug)
    .map((other) => ({
      slug: other.slug,
      name: other.name,
      km: straightLineKm(facts.latitude, facts.longitude, other.latitude, other.longitude),
    }))
    .sort((a, b) => a.km - b.km)
    .slice(0, count)
}
