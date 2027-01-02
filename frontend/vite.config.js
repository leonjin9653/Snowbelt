import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { PREFERENCE_KEY, THEME_COLORS } from './src/lib/theme.js'

// Sets day or night on <html> before the page first paints (the address's ?theme=, then
// the visitor's saved choice, then the sun), so night visitors never
// see a flash of the day colours while the app's JavaScript downloads. It inlines
// src/lib/daylight.js itself, so the sunset maths lives in one place.
function themeBeforePaint() {
  return {
    name: 'theme-before-paint',
    transformIndexHtml(html) {
      const daylight = readFileSync(new URL('./src/lib/daylight.js', import.meta.url), 'utf8')
        .replace(/^export /gm, '')
      const script = `<script>(function () {
${daylight}
var colors = ${JSON.stringify(THEME_COLORS)};
var theme = new URLSearchParams(location.search).get('theme');
if (theme !== 'day' && theme !== 'night') {
  try { theme = localStorage.getItem(${JSON.stringify(PREFERENCE_KEY)}); } catch (e) { theme = null; }
}
if (theme !== 'day' && theme !== 'night') theme = isNight(new Date()) ? 'night' : 'day';
if (theme === 'night') document.documentElement.dataset.theme = 'night';
document.querySelector('meta[name="theme-color"]').setAttribute('content', colors[theme]);
})()</script>`
      return html.replace('</head>', `${script}\n  </head>`)
    },
  }
}

// Dev only: the built site serves /resorts, /resorts/<slug> and /privacy (scripts/build-pages.mjs),
// but the dev server has no built pages, so it would show the map there. This sends
// those addresses to the page template instead, so the map's links work in dev too.
function resortPagesInDev() {
  return {
    name: 'resort-pages-in-dev',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        if (/^\/privacy\/?(?:\?|$)/.test(req.url)) req.url = '/resort.html'
        const match = req.url.match(/^\/resorts(?:\/([a-z-]+))?\/?(?:\?(.*))?$/)
        if (match) {
          const params = new URLSearchParams(match[2] ?? '')
          if (match[1]) params.set('resort', match[1])
          const query = params.toString()
          req.url = `/resort.html${query ? `?${query}` : ''}`
        }
        next()
      })
    },
  }
}

// Cloudflare sets CF_PAGES. Without these the build would pass, and the live site would
// ask for conditions at 127.0.0.1 or show watermarked map tiles.
function needLiveSettings() {
  return {
    name: 'need-live-settings',
    apply: 'build',
    config() {
      if (!process.env.CF_PAGES) return
      const missing = ['VITE_API_URL', 'VITE_CARTO_KEY'].filter((name) => !process.env[name])
      if (missing.length) throw new Error(`Set ${missing.join(' and ')} in Cloudflare Pages, for this environment`)
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), themeBeforePaint(), resortPagesInDev(), needLiveSettings()],
  // Two pages: the map (index.html) and the template every resort page is built
  // from (resort.html, filled in by scripts/build-pages.mjs). Each gets its own bundle,
  // so the resort pages never load Leaflet.
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        resort: fileURLToPath(new URL('./resort.html', import.meta.url)),
      },
    },
  },
  // Dev only: run `VITE_API_URL=/live-api npm run dev -- --host` to see the real
  // production data, also from a phone on the same Wi-Fi (same origin, so no CORS).
  // Add LIVE_API=http://127.0.0.1:8000 to use an API running on this computer instead.
  server: {
    proxy: {
      '/live-api': {
        target: process.env.LIVE_API ?? 'https://snowbelt-api.vercel.app',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/live-api/, ''),
      },
    },
  },
})
