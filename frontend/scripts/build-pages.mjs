// Builds the resort pages after `vite build` (see "build" in package.json).
//
// `vite build` makes dist/resort.html, a template with the page's script and styles.
// `vite build --ssr src/pages/render.jsx` makes dist-ssr/render.js, which turns a
// resort into HTML without a browser. This script fills the template once per resort:
//   dist/resorts/<slug>.html  served at /resorts/<slug>
//   dist/resorts.html         served at /resorts (the list of all pages)
//   dist/404.html             served, with a 404 status, for any address that doesn't exist
//   dist/sitemap.xml          the addresses search engines should know about
// then deletes the bare template, so it's never served on its own.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'

const dist = new URL('../dist/', import.meta.url)
const {
  headTags,
  indexMeta,
  isListed,
  NOT_FOUND_META,
  pageData,
  renderIndex,
  renderNotFound,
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
writePage('404.html', { meta: NOT_FOUND_META, html: renderNotFound(), data: { page: 'not-found' } })
writeFileSync(new URL('sitemap.xml', dist), sitemap(RESORT_FACTS))

rmSync(templateUrl)
const listed = RESORT_FACTS.filter(isListed).length
console.log(`Built ${RESORT_FACTS.length} resort pages (${listed} open to search engines), the list and the 404 page.`)
