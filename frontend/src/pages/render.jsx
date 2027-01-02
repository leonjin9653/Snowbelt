/* eslint-disable react/only-export-components -- a build entry, not a component module */
// Server side of the resort pages: scripts/build-pages.mjs imports the built copy of
// this file and turns each hill into plain HTML, so the page's lasting text is there
// before any JavaScript runs (and for search engines).
import { renderToString } from 'react-dom/server'
import { factsFor, RESORT_FACTS } from '../data/resortFacts.js'
import { nearestHills } from '../lib/nearby.js'
import { NotFound } from './NotFound.jsx'
import { Privacy } from './Privacy.jsx'
import { ResortIndex } from './ResortIndex.jsx'
import { ResortPage } from './ResortPage.jsx'

export * from './head.js'
export * from './headers.js'
export { RESORT_FACTS }

// What the browser needs to pick up where the built HTML left off
export function pageData(slug) {
  if (slug === null) return { page: 'index' }
  const facts = factsFor(slug)
  return { page: 'resort', slug, nearby: nearestHills(facts, RESORT_FACTS) }
}

export function renderResort(slug) {
  const { nearby } = pageData(slug)
  return renderToString(<ResortPage facts={factsFor(slug)} nearby={nearby} />)
}

export function renderIndex() {
  return renderToString(<ResortIndex resorts={RESORT_FACTS} />)
}

export function renderPrivacy() {
  return renderToString(<Privacy />)
}

export function renderNotFound() {
  return renderToString(<NotFound />)
}
