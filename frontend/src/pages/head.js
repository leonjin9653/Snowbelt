// What search engines and link previews read about each page: the tags in <head>,
// plus sitemap.xml. Used by scripts/build-pages.mjs only. Plain text, no React.

export const SITE_URL = 'https://snowbeltski.com'

// Text going into HTML or XML: & < > " can't be read as markup
const escapeText = (text) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// JSON for a <script> tag: "<" is written as \u003c, so it can't close the tag early
export const scriptJson = (data) => JSON.stringify(data).replace(/</g, '\\u003c')

// The page's place on the site (Home > Resorts > name), which Google can show in
// place of the address. It matches the breadcrumb people see on the page.
function breadcrumbs(steps) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: steps.map(([name, path], i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name,
      item: SITE_URL + path,
    })),
  }
}

// A hill's page is offered to search engines once Leon has checked its facts
// (`checkedOn` in resortFacts.js). Until then it has "noindex" and isn't in the sitemap.
export const isListed = (facts) => Boolean(facts.checkedOn)

export function resortMeta(facts) {
  // Only promise the report where snowbelt shows today's (the others have a note)
  const hasReport = !facts.reportNote
  return {
    title: `${facts.name}: ${hasReport ? 'snow conditions' : 'weather'} and forecast | snowbelt`,
    description: hasReport
      ? `Today's conditions at ${facts.name} (${facts.area}): what's open, new snow, an hour-by-hour forecast and nearby hills.`
      : `The weather at ${facts.name} (${facts.area}): an hour-by-hour forecast, nearby hills and a link to the resort's own snow report.`,
    path: `/resorts/${facts.slug}`,
    listed: isListed(facts),
    steps: [
      ['Home', '/'],
      ['Resorts', '/resorts'],
      [facts.name, `/resorts/${facts.slug}`],
    ],
  }
}

// The list of all pages is worth finding once at least one page it links to is
export function indexMeta(allFacts) {
  return {
    title: 'Southern Ontario ski resorts | snowbelt',
    description: 'Every southern Ontario ski hill on snowbelt, each with its own conditions page.',
    path: '/resorts',
    listed: allFacts.some(isListed),
    steps: [
      ['Home', '/'],
      ['Resorts', '/resorts'],
    ],
  }
}

export const PRIVACY_META = {
  title: 'Privacy | snowbelt',
  description: 'What snowbelt collects and what it doesn’t: your location, visit counts and the companies that run parts of the site.',
  path: '/privacy',
  listed: true,
  steps: [
    ['Home', '/'],
    ['Privacy', '/privacy'],
  ],
}

// No path: a missing page has no address of its own to point to
export const NOT_FOUND_META = {
  title: 'Page not found | snowbelt',
  description: 'This page doesn’t exist on snowbelt.',
  listed: false,
}

export function headTags({ title, description, path, listed, steps }) {
  const tags = [
    `<title>${escapeText(title)}</title>`,
    `<meta name="description" content="${escapeText(description)}" />`,
  ]
  if (!listed) tags.push('<meta name="robots" content="noindex" />')
  if (path) {
    const url = SITE_URL + path
    tags.push(
      // The one true address, however the visitor got here (www, ?theme=night, …)
      `<link rel="canonical" href="${url}" />`,
      // The card shown when someone shares the link
      '<meta property="og:type" content="website" />',
      '<meta property="og:site_name" content="snowbelt" />',
      `<meta property="og:url" content="${url}" />`,
      `<meta property="og:title" content="${escapeText(title)}" />`,
      `<meta property="og:description" content="${escapeText(description)}" />`,
      `<meta property="og:image" content="${SITE_URL}/og-image.png" />`,
      '<meta property="og:image:width" content="1200" />',
      '<meta property="og:image:height" content="630" />',
      '<meta property="og:image:alt" content="The snowbelt logo: a map pin with two snowy peaks" />',
      '<meta name="twitter:card" content="summary_large_image" />',
    )
  }
  if (steps) tags.push(`<script type="application/ld+json">${scriptJson(breadcrumbs(steps))}</script>`)
  return tags.join('\n    ')
}

// The addresses search engines should know about: the map, and every listed page
export function sitemap(allFacts) {
  const paths = ['/', ...[indexMeta(allFacts), ...allFacts.map(resortMeta), PRIVACY_META].filter((m) => m.listed).map((m) => m.path)]
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map((path) => `  <url><loc>${SITE_URL}${path}</loc></url>`).join('\n')}
</urlset>
`
}
