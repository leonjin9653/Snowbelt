// What dist/_headers says: the response headers Cloudflare Pages adds to every page.
// Used by scripts/build-pages.mjs only.
import { createHash } from 'node:crypto'

// The one inline script (day or night before the first paint, vite.config.js) is allowed
// by its hash, so an inline script anyone else slips into the page wouldn't run.
// Browsers turn Windows line endings into plain ones before they compare, so we do too.
export function inlineScriptHashes(html) {
  return [...html.replaceAll('\r\n', '\n').matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
    ([, code]) => `'sha256-${createHash('sha256').update(code).digest('base64')}'`,
  )
}

// A Content-Security-Policy lists where a page may load things from; browsers block the
// rest and say so in the console. Anything new from another site has to be added here.
// Cloudflare adds its Web Analytics script to the live pages itself (D28). It reports back
// to our own domain, so connect-src needs nothing extra.
// style-src needs 'unsafe-inline': React and Leaflet place things with style attributes.
export function headersFile({ html, apiUrl }) {
  const api = /^https?:/.test(apiUrl) ? ` ${new URL(apiUrl).origin}` : ''
  const policy = [
    "default-src 'self'",
    `script-src 'self' https://static.cloudflareinsights.com ${inlineScriptHashes(html).join(' ')}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: https://*.basemaps.cartocdn.com",
    `connect-src 'self'${api}`,
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ')
  return `# Written by scripts/build-pages.mjs (src/pages/headers.js)
/*
  X-Frame-Options: DENY
  Content-Security-Policy: ${policy}

# These names change whenever the file does, so browsers can keep them for a year.
# (Cloudflare never caches a 404, so a missing file can't get stuck.)
/assets/*
  Cache-Control: public, max-age=31536000, immutable
`
}
