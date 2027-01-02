// Browser side of the resort pages. The HTML is already built (render.jsx); React
// "hydrates" it: it attaches to the existing elements instead of drawing them again,
// then the page loads today's conditions.
import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'

import '@fontsource-variable/jost'
import '../styles/tokens.css'
import '../styles/app.css'
import '../styles/effects.css'
import '../styles/page.css'

import { ErrorBoundary } from '../components/ErrorBoundary.jsx'
import { factsFor, RESORT_FACTS } from '../data/resortFacts.js'
import { nearestHills } from '../lib/nearby.js'
import { startThemeClock } from '../lib/theme.js'
import { NotFound } from './NotFound.jsx'
import { Privacy } from './Privacy.jsx'
import { ResortIndex } from './ResortIndex.jsx'
import { ResortPage } from './ResortPage.jsx'

startThemeClock()

// The build puts {page, slug, nearby} in a JSON script tag. In development there's
// no built HTML, so the page is drawn from scratch for /resorts/<slug> (or
// /resort.html?resort=<slug>), and /resorts gets the list.
function readPageData() {
  try {
    return { built: true, ...JSON.parse(document.getElementById('page-data').textContent) }
  } catch {
    if (location.pathname.startsWith('/privacy')) return { built: false, page: 'privacy' }
    const slug =
      location.pathname.match(/^\/resorts\/([a-z-]+)/)?.[1] ??
      new URLSearchParams(location.search).get('resort')
    const facts = factsFor(slug)
    if (!facts) return { built: false, page: slug ? 'not-found' : 'index' }
    return { built: false, page: 'resort', slug, nearby: nearestHills(facts, RESORT_FACTS) }
  }
}

const data = readPageData()
let page = <NotFound />
if (data.page === 'resort') page = <ResortPage facts={factsFor(data.slug)} nearby={data.nearby} />
if (data.page === 'privacy') page = <Privacy />
if (data.page === 'index') page = <ResortIndex resorts={RESORT_FACTS} />
const app = (
  <StrictMode>
    <ErrorBoundary>{page}</ErrorBoundary>
  </StrictMode>
)
const root = document.getElementById('root')
if (data.built) hydrateRoot(root, app)
else createRoot(root).render(app)
