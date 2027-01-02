// Builds the resort pages after `vite build` (see "build" in package.json).
//
// `vite build` makes dist/resort.html, a template with the page's script and styles.
// `vite build --ssr src/pages/render.jsx` makes dist-ssr/render.js, which turns a
// resort into HTML without a browser. This script fills the template once per resort:
//   dist/resorts/<slug>.html  served at /resorts/<slug>
//   dist/resorts.html         served at /resorts (the list of all pages)
//   dist/privacy.html         served at /privacy
//   dist/404.html             served, with a 404 status, for any address that doesn't exist
//   dist/sitemap.xml          the addresses search engines should know about
//   dist/_headers             security and caching headers, which Cloudflare Pages reads
// then deletes the bare template, so it's never served on its own.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { loadEnv } from 'vite'

const dist = new URL('../dist/', import.meta.url)
const {
  headersFile,
  headTags,
  indexMeta,
  isListed,
  NOT_FOUND_META,
  pageData,
  PRIVACY_META,
  renderIndex,
  renderNotFound,
  renderPrivacy,
  renderResort,
  resortMeta,
  RESORT_FACTS,
  scriptJson,
  sitemap,
} = await import(new URL('../dist-ssr/render.js', import.meta.url).href)

const templateUrl = new URL('resort.html', dist)
const template = readFileSync(templateUrl, 'utf8')
for (const marker of ['<!--page-head-->', '<!--page-html-->', '<!--page-data-->']) {
  if (!template.includes(marker)) throw new Error(`resort.html is missing ${marker}`)
}

function writePage(file, { meta, html, data }) {
  const page = template
    .replace('<!--page-head-->', () => headTags(meta))
    .replace('<!--page-html-->', () => html)
    .replace('<!--page-data-->', () => scriptJson(data))
  writeFileSync(new URL(file, dist), page)
}

mkdirSync(new URL('resorts/', dist), { recursive: true })
for (const facts of RESORT_FACTS) {
  writePage(`resorts/${facts.slug}.html`, {
    meta: resortMeta(facts),
    html: renderResort(facts.slug),
    data: pageData(facts.slug),
  })
}
writePage('resorts.html', { meta: indexMeta(RESORT_FACTS), html: renderIndex(), data: pageData(null) })
writePage('privacy.html', { meta: PRIVACY_META, html: renderPrivacy(), data: { page: 'privacy' } })
writePage('404.html', { meta: NOT_FOUND_META, html: renderNotFound(), data: { page: 'not-found' } })
writeFileSync(new URL('sitemap.xml', dist), sitemap(RESORT_FACTS))

// The same settings `vite build` read: the environment (Cloudflare), then .env files
const { VITE_API_URL } = loadEnv('production', fileURLToPath(new URL('..', import.meta.url)))
writeFileSync(
  new URL('_headers', dist),
  headersFile({ html: readFileSync(new URL('index.html', dist), 'utf8'), apiUrl: VITE_API_URL ?? '' }),
)

rmSync(templateUrl)
const listed = RESORT_FACTS.filter(isListed).length
console.log(`Built ${RESORT_FACTS.length} resort pages (${listed} open to search engines), the list, the privacy page and the 404 page.`)
