// Builds the resort pages after `vite build` (see "build" in package.json).
//
// `vite build` makes dist/resort.html, a template with the page's script and styles.
// `vite build --ssr src/pages/render.jsx` makes dist-ssr/render.js, which turns a
// resort into HTML without a browser. This script fills the template once per resort:
//   dist/resorts/<slug>.html  served at /resorts/<slug>
//   dist/resorts.html         served at /resorts (the list of all pages)
// then deletes the bare template, so it's never served on its own.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'

const dist = new URL('../dist/', import.meta.url)
const { pageData, renderIndex, renderResort, RESORT_FACTS } = await import(
  new URL('../dist-ssr/render.js', import.meta.url).href
)

const templateUrl = new URL('resort.html', dist)
const template = readFileSync(templateUrl, 'utf8')
for (const marker of ['<!--page-head-->', '<!--page-html-->', '<!--page-data-->']) {
  if (!template.includes(marker)) throw new Error(`resort.html is missing ${marker}`)
}

// Text going into HTML: & < > " can't be read as markup
const escapeHtml = (text) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function page({ title, description, html, data }) {
  const head = `<title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(description)}" />`
  // "<" is written as \u003c, so nothing in the data can close the <script> tag early
  const json = JSON.stringify(data).replace(/</g, '\\u003c')
  return template
    .replace('<!--page-head-->', () => head)
    .replace('<!--page-html-->', () => html)
    .replace('<!--page-data-->', () => json)
}

mkdirSync(new URL('resorts/', dist), { recursive: true })
for (const facts of RESORT_FACTS) {
  const html = page({
    title: `${facts.name}: snow conditions and forecast | snowbelt`,
    description: `Today's conditions at ${facts.name} (${facts.area}): what's open, new snow, an hour-by-hour forecast and nearby hills.`,
    html: renderResort(facts.slug),
    data: pageData(facts.slug),
  })
  writeFileSync(new URL(`resorts/${facts.slug}.html`, dist), html)
}

writeFileSync(
  new URL('resorts.html', dist),
  page({
    title: 'Southern Ontario ski resorts | snowbelt',
    description: 'Every southern Ontario ski hill on snowbelt, each with its own conditions page.',
    html: renderIndex(),
    data: pageData(null),
  }),
)

rmSync(templateUrl)
console.log(`Built ${RESORT_FACTS.length} resort pages and the list of all pages.`)
